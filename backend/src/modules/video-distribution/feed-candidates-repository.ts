import type { Prisma, PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import { publicFileKeyFromUrl } from "@/utils/public-origin";
import { verifiedProfessionalProfileWhere } from "@/utils/subscription-entitlement";
import {
  DistributionPresentationCandidates,
  type PresentationVideoCandidate,
} from "./presentation-candidates-repository";

export type FeedVideoCandidate = {
  professionalId: string;
  postId: string;
  replyId: string | null;
  mediaId: string | null;
  mediaUrl: string;
  communitySlug: string;
  kind: "original" | "response";
};

export type FeedCandidatePageInput = {
  professionalId: string;
  communitySlug?: string;
  kind: "original" | "response";
  afterId?: string;
  sourceId?: string;
  limit?: number;
};

export type PresentationFeedCandidate = PresentationVideoCandidate & {
  postId: null;
  replyId: null;
  mediaId: null;
  communitySlug: "";
};
export type FeedCandidate = FeedVideoCandidate | PresentationFeedCandidate;
type PostLocator = Pick<
  FeedVideoCandidate,
  "professionalId" | "kind" | "postId" | "replyId" | "mediaId"
>;
type PresentationLocator = Pick<PresentationFeedCandidate, "professionalId" | "kind" | "profileId">;

type PendingCandidate = FeedVideoCandidate & { parentId: string | null };

// This is a catalog page, not a ranking. Continue nextAfterId even on an empty page.
export class DistributionFeedCandidatesRepository {
  constructor(private readonly db: PrismaClient) {}

  // Read-only catalog for an already scoped feed. Includes nested video replies.
  async forPosts(postIds: readonly string[]): Promise<FeedVideoCandidate[]> {
    const candidates: FeedVideoCandidate[] = [];
    const professional: Prisma.userWhereInput = {
      active: true,
      deleted: false,
      role: "psicologo",
      psychologist_profile: {
        is: { deleted: false, published: true, ...verifiedProfessionalProfileWhere() },
      },
    };
    for (let offset = 0; offset < postIds.length; offset += 500) {
      const post: Prisma.community_postWhereInput = {
        id: { in: postIds.slice(offset, offset + 500) },
        deleted: false,
        status: "publicado",
        author: { active: true, deleted: false },
        community: { active: true, deleted: false },
      };
      const originals = await this.db.community_post.findMany({
        where: { ...post, author: professional },
        orderBy: { id: "asc" },
        select: {
          id: true,
          author_id: true,
          media_url: true,
          media_type: true,
          community: { select: { slug: true } },
          media_items: {
            where: { deleted: false },
            orderBy: [{ position: "asc" }, { id: "asc" }],
            select: { id: true, media_url: true, media_type: true },
          },
        },
      });
      const replies = await this.db.post_reply.findMany({
        where: { post, deleted: false, media_type: "video", author: professional },
        orderBy: { id: "asc" },
        select: {
          id: true,
          post_id: true,
          author_id: true,
          parent_reply_id: true,
          media_url: true,
          post: { select: { community: { select: { slug: true } } } },
        },
      });
      const pending: PendingCandidate[] = [];
      for (const row of originals) {
        const stored = row.media_items.filter((item) => item.media_url && item.media_type);
        for (const media of stored.length ? stored : [{ ...row, id: null }]) {
          if (media.media_type !== "video" || !media.media_url) continue;
          pending.push({
            professionalId: row.author_id,
            postId: row.id,
            replyId: null,
            mediaId: media.id,
            mediaUrl: media.media_url,
            communitySlug: row.community.slug,
            kind: "original",
            parentId: null,
          });
        }
      }
      for (const row of replies) {
        if (!row.media_url) continue;
        pending.push({
          professionalId: row.author_id,
          postId: row.post_id,
          replyId: row.id,
          mediaId: null,
          mediaUrl: row.media_url,
          communitySlug: row.post.community.slug,
          kind: "response",
          parentId: row.parent_reply_id,
        });
      }
      candidates.push(...(await this.available(pending)));
    }
    return candidates;
  }

  async presentation(
    professionalId: string,
    profileId?: string,
  ): Promise<PresentationFeedCandidate | null> {
    const candidate = await new DistributionPresentationCandidates(this.db).lookup(
      professionalId,
      profileId,
    );
    return candidate
      ? { ...candidate, postId: null, replyId: null, mediaId: null, communitySlug: "" }
      : null;
  }

  lookup(input: PostLocator): Promise<FeedVideoCandidate | null>;
  lookup(input: PresentationLocator): Promise<PresentationFeedCandidate | null>;
  lookup(input: PostLocator | PresentationLocator): Promise<FeedCandidate | null>;
  async lookup(input: PostLocator | PresentationLocator): Promise<FeedCandidate | null> {
    if (input.kind === "presentation")
      return this.presentation(input.professionalId, input.profileId);
    if (
      (input.kind === "response" && !input.replyId) ||
      (input.kind === "original" && input.replyId)
    )
      return null;
    const page = await this.page({
      professionalId: input.professionalId,
      kind: input.kind,
      sourceId: input.replyId ?? input.postId,
      limit: 1,
    });
    return (
      page.candidates.find(
        (candidate) =>
          candidate.postId === input.postId &&
          candidate.replyId === input.replyId &&
          candidate.mediaId === input.mediaId,
      ) ?? null
    );
  }

  async page(input: FeedCandidatePageInput) {
    const limit = input.limit ?? 50;
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100 || !input.professionalId)
      throw new Error("invalid_feed_candidate_page");
    if (input.sourceId !== undefined && (!input.sourceId || input.afterId !== undefined))
      throw new Error("invalid_feed_candidate_lookup");
    const professional: Prisma.userWhereInput = {
      active: true,
      deleted: false,
      role: "psicologo",
      psychologist_profile: {
        is: { deleted: false, published: true, ...verifiedProfessionalProfileWhere() },
      },
    };
    const postWhere: Prisma.community_postWhereInput = {
      deleted: false,
      status: "publicado",
      author: { active: true, deleted: false },
      community: {
        active: true,
        deleted: false,
        ...(input.communitySlug ? { slug: input.communitySlug } : {}),
      },
    };
    const sourceWhere = {
      author_id: input.professionalId,
      ...(input.afterId ? { id: { gt: input.afterId } } : {}),
      ...(input.sourceId ? { id: input.sourceId } : {}),
    };
    const pending: PendingCandidate[] = [];
    let sourceIds: string[];
    if (input.kind === "original") {
      const rows = await this.db.community_post.findMany({
        where: {
          ...postWhere,
          ...sourceWhere,
          author: professional,
          OR: [
            { media_type: "video" },
            { media_items: { some: { deleted: false, media_type: "video" } } },
          ],
        },
        orderBy: { id: "asc" },
        take: limit + 1,
        select: {
          id: true,
          media_type: true,
          media_url: true,
          community: { select: { slug: true } },
          media_items: {
            where: { deleted: false },
            orderBy: [{ position: "asc" }, { id: "asc" }],
            select: { id: true, media_type: true, media_url: true },
          },
        },
      });
      sourceIds = rows.map((row) => row.id);
      for (const row of rows.slice(0, limit)) {
        const stored = row.media_items.filter((item) => item.media_url && item.media_type);
        const media = stored.length ? stored : [{ ...row, id: null }];
        for (const item of media) {
          if (item.media_type !== "video" || !item.media_url) continue;
          pending.push({
            professionalId: input.professionalId,
            postId: row.id,
            replyId: null,
            parentId: null,
            mediaId: item.id,
            mediaUrl: item.media_url,
            communitySlug: row.community.slug,
            kind: "original",
          });
        }
      }
    } else {
      const rows = await this.db.post_reply.findMany({
        where: {
          ...sourceWhere,
          deleted: false,
          media_type: "video",
          author: professional,
          post: postWhere,
        },
        orderBy: { id: "asc" },
        take: limit + 1,
        select: {
          id: true,
          post_id: true,
          parent_reply_id: true,
          media_url: true,
          post: { select: { community: { select: { slug: true } } } },
        },
      });
      sourceIds = rows.map((row) => row.id);
      for (const row of rows.slice(0, limit)) {
        if (!row.media_url) continue;
        pending.push({
          professionalId: input.professionalId,
          postId: row.post_id,
          replyId: row.id,
          parentId: row.parent_reply_id,
          mediaId: null,
          mediaUrl: row.media_url,
          communitySlug: row.post.community.slug,
          kind: "response",
        });
      }
    }
    const candidates = await this.available(pending);
    return {
      candidates,
      nextAfterId: sourceIds.length > limit ? sourceIds[limit - 1] : null,
    };
  }

  private async available(pending: PendingCandidate[]): Promise<FeedVideoCandidate[]> {
    const ids = [
      ...new Set(
        pending.flatMap((item) => {
          const id = videoAssetIdFromReference(item.mediaUrl);
          return id ? [id] : [];
        }),
      ),
    ];
    const assets = new Map<
      string,
      { owner_id: string; context_id: string | null; purpose: string }
    >();
    for (let offset = 0; offset < ids.length; offset += 500) {
      const rows = await this.db.video_asset.findMany({
        where: {
          id: { in: ids.slice(offset, offset + 500) },
          status: "ready",
          deleted: false,
          provider: "cloudflare_stream",
          owner: { active: true, deleted: false },
        },
        select: { id: true, owner_id: true, context_id: true, purpose: true },
      });
      for (const row of rows) assets.set(row.id, row);
    }
    const parents = new Map<string, { post_id: string; parent_reply_id: string | null }>();
    let frontier = [...new Set(pending.flatMap((item) => (item.parentId ? [item.parentId] : [])))];
    const queried = new Set<string>();
    while (frontier.length) {
      const next = new Set<string>();
      for (let offset = 0; offset < frontier.length; offset += 500) {
        const batch = frontier.slice(offset, offset + 500);
        for (const id of batch) queried.add(id);
        const rows = await this.db.post_reply.findMany({
          where: { id: { in: batch }, deleted: false, author: { active: true, deleted: false } },
          select: { id: true, post_id: true, parent_reply_id: true },
        });
        for (const row of rows) {
          parents.set(row.id, row);
          if (row.parent_reply_id && !queried.has(row.parent_reply_id))
            next.add(row.parent_reply_id);
        }
      }
      frontier = [...next].filter((id) => !queried.has(id));
    }
    return pending
      .filter((item) => {
        const visited = new Set(item.replyId ? [item.replyId] : []);
        let parentId = item.parentId;
        while (parentId) {
          if (visited.has(parentId)) return false;
          visited.add(parentId);
          const parent = parents.get(parentId);
          if (!parent || parent.post_id !== item.postId) return false;
          parentId = parent.parent_reply_id;
        }
        const id = videoAssetIdFromReference(item.mediaUrl);
        if (!id) return Boolean(publicFileKeyFromUrl(item.mediaUrl, ["posts/media/"]));
        const asset = assets.get(id);
        return (
          asset?.owner_id === item.professionalId &&
          asset.context_id === (item.kind === "original" ? item.communitySlug : item.postId) &&
          asset.purpose === (item.kind === "original" ? "community_post" : "community_reply")
        );
      })
      .map(({ parentId: _parentId, ...item }) => item);
  }
}
