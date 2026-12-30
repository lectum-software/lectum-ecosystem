import type { Prisma, PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import { publicFileKeyFromUrl } from "@/utils/public-origin";
import { verifiedProfessionalProfileWhere } from "@/utils/subscription-entitlement";
import { DistributionEnrollmentRepository } from "./enrollment-repository";

export type DistributionPublication = {
  kind: "presentation" | "post" | "reply";
  id: string;
};

const professionalWhere = (): Prisma.userWhereInput => ({
  role: "psicologo",
  active: true,
  deleted: false,
  psychologist_profile: {
    is: { deleted: false, published: true, ...verifiedProfessionalProfileWhere() },
  },
});
const visiblePostWhere = (): Prisma.community_postWhereInput => ({
  deleted: false,
  status: "publicado",
  community: { active: true, deleted: false },
  author: { active: true, deleted: false },
});

export class DistributionPublicationEntryRepository {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
  ) {}

  private async available(url: string | null, ownerId: string, contextId: string, purpose: string) {
    const assetId = videoAssetIdFromReference(url);
    if (!assetId)
      return Boolean(
        publicFileKeyFromUrl(url, [
          purpose === "profile_presentation" ? "psychologist/video/" : "posts/media/",
        ]),
      );
    return Boolean(
      await this.db.video_asset.findFirst({
        where: {
          id: assetId,
          owner_id: ownerId,
          context_id: contextId,
          purpose,
          status: "ready",
          deleted: false,
          provider: "cloudflare_stream",
          owner: { active: true, deleted: false },
        },
        select: { id: true },
      }),
    );
  }

  private async owner(publication: DistributionPublication): Promise<string | null> {
    if (publication.kind === "presentation") {
      const profile = await this.db.psychologist_profile.findFirst({
        where: {
          user_id: publication.id,
          deleted: false,
          published: true,
          user: professionalWhere(),
        },
        select: { id: true, user_id: true, video_url: true },
      });
      return profile &&
        (await this.available(
          profile.video_url,
          profile.user_id,
          profile.id,
          "profile_presentation",
        ))
        ? profile.user_id
        : null;
    }
    if (publication.kind === "post") {
      const post = await this.db.community_post.findFirst({
        where: { ...visiblePostWhere(), id: publication.id, author: professionalWhere() },
        select: {
          author_id: true,
          media_url: true,
          media_type: true,
          community: { select: { slug: true } },
          media_items: { where: { deleted: false }, select: { media_url: true, media_type: true } },
        },
      });
      if (!post) return null;
      const stored = post.media_items.filter((item) => item.media_url && item.media_type);
      const media = stored.length ? stored : [post];
      for (const item of media)
        if (
          item.media_type === "video" &&
          (await this.available(
            item.media_url,
            post.author_id,
            post.community.slug,
            "community_post",
          ))
        )
          return post.author_id;
      return null;
    }
    const reply = await this.db.post_reply.findFirst({
      where: {
        id: publication.id,
        deleted: false,
        media_type: "video",
        author: professionalWhere(),
        post: visiblePostWhere(),
      },
      select: { id: true, author_id: true, post_id: true, parent_reply_id: true, media_url: true },
    });
    if (!reply) return null;
    const visited = new Set([reply.id]);
    let parentId = reply.parent_reply_id;
    while (parentId) {
      if (visited.has(parentId)) return null;
      visited.add(parentId);
      const parent = await this.db.post_reply.findFirst({
        where: {
          id: parentId,
          post_id: reply.post_id,
          deleted: false,
          author: { active: true, deleted: false },
        },
        select: { parent_reply_id: true },
      });
      if (!parent) return null;
      parentId = parent.parent_reply_id;
    }
    return (await this.available(
      reply.media_url,
      reply.author_id,
      reply.post_id,
      "community_reply",
    ))
      ? reply.author_id
      : null;
  }

  async enroll(publication: DistributionPublication) {
    if (
      !(await this.db.distribution_activation.findUnique({
        where: { id: this.activationId },
        select: { id: true },
      }))
    )
      return 0;
    const ownerId = await this.owner(publication);
    return ownerId
      ? new DistributionEnrollmentRepository(this.db, this.activationId).enroll([ownerId])
      : 0;
  }

  // Cyclic keyset scan avoids starving later accounts behind users with no video.
  // Publication records themselves are the retry source; no provider call is made.
  async reconcile(afterId: string | null = null, limit = 25): Promise<string | null> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
      throw new Error("invalid_entry_batch");
    if (
      !(await this.db.distribution_activation.findUnique({
        where: { id: this.activationId },
        select: { id: true },
      }))
    )
      return null;
    const users = await this.db.user.findMany({
      where: {
        ...professionalWhere(),
        ...(afterId ? { id: { gt: afterId } } : {}),
        distribution_initial_position: { is: null },
      },
      orderBy: { id: "asc" },
      take: limit,
      select: { id: true },
    });
    for (const user of users) {
      try {
        if (await this.enroll({ kind: "presentation", id: user.id })) continue;
        for (const kind of ["post", "reply"] as const) {
          let cursor: string | null = null;
          let enrolled = false;
          do {
            const common = {
              author_id: user.id,
              deleted: false,
              ...(cursor ? { id: { gt: cursor } } : {}),
            };
            const rows: { id: string }[] =
              kind === "post"
                ? await this.db.community_post.findMany({
                    where: {
                      ...common,
                      ...visiblePostWhere(),
                      author_id: user.id,
                      OR: [
                        { media_type: "video" },
                        { media_items: { some: { deleted: false, media_type: "video" } } },
                      ],
                    },
                    orderBy: { id: "asc" },
                    take: 100,
                    select: { id: true },
                  })
                : await this.db.post_reply.findMany({
                    where: { ...common, media_type: "video", post: visiblePostWhere() },
                    orderBy: { id: "asc" },
                    take: 100,
                    select: { id: true },
                  });
            for (const row of rows)
              if (await this.enroll({ kind, id: row.id })) {
                enrolled = true;
                break;
              }
            cursor = rows.length === 100 ? rows.at(-1)!.id : null;
          } while (cursor && !enrolled);
          if (enrolled) break;
        }
      } catch {
        // Revisit the failed account on the next cycle, without starving later IDs.
        console.error("[VIDEO_DISTRIBUTION] Ingresso adiado para proxima rodada.");
      }
    }
    return users.length === limit ? users.at(-1)!.id : null;
  }
}
