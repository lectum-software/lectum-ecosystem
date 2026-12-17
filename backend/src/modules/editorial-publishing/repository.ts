import type { Prisma, PrismaClient } from "@/external/generated/prisma/client";
import {
  assertApprovalTime,
  EDITORIAL_EMAIL,
  EDITORIAL_SHEET,
  EditorialError,
  type EditorialSnapshot,
  isAnonymousName,
  MAX_PUBLICATION_DELAY_MS,
  snapshotHash,
} from "./policy";

type Transaction = Prisma.TransactionClient;
export class EditorialRepository {
  constructor(private readonly db: PrismaClient) {}
  private async transaction<T>(run: (tx: Transaction) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.db.$transaction(run, { isolationLevel: "Serializable", timeout: 30000 });
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (attempt >= 3 || (code !== "P2034" && code !== "P2002")) throw error;
      }
    }
  }
  async authorize(adminId: string, tx: Transaction = this.db) {
    const admin = await tx.admin.findFirst({
      where: {
        id: adminId,
        email: EDITORIAL_EMAIL,
        active: true,
        deleted: false,
        confirmed: true,
        need_reset: false,
      },
      select: { id: true },
    });
    if (!admin) throw new EditorialError("editorial_forbidden");
    return admin;
  }
  async import(
    adminId: string,
    posts: EditorialSnapshot[],
    now = new Date(),
    sourceRevision?: string,
  ) {
    return this.transaction(async (tx) => {
      await this.authorize(adminId, tx);
      const author = await tx.user.upsert({
        where: { email: EDITORIAL_EMAIL },
        update: {},
        create: {
          email: EDITORIAL_EMAIL,
          name: "Lectum",
          role: "paciente",
          provider: "internal_editorial",
          confirmed: true,
          confirmed_date: now,
        },
        select: { id: true, role: true, active: true, deleted: true },
      });
      if (author.role !== "paciente" || !author.active || author.deleted)
        throw new EditorialError("editorial_unavailable");
      const results = [];
      for (const input of posts) {
        const revision = snapshotHash(input);
        const existing = await tx.editorial_schedule.findUnique({
          where: { source_id: input.source_id },
        });
        if (existing) {
          if (existing.source_revision && !sourceRevision)
            throw new EditorialError("editorial_conflict");
          if (existing.status !== "cancelled") {
            if (
              existing.revision !== revision ||
              (existing.source_revision || undefined) !== sourceRevision
            )
              throw new EditorialError("editorial_conflict");
            results.push(existing);
            continue;
          }
          if (
            input.replaces_revision !== existing.revision ||
            (!sourceRevision && new Date(input.approved_at) <= existing.updated_at)
          )
            throw new EditorialError("editorial_conflict");
        }
        assertApprovalTime(input, now);
        const community = await tx.community.findFirst({
          where: { slug: input.community_slug, active: true, deleted: false },
          select: { id: true },
        });
        if (!community) throw new EditorialError("editorial_invalid");
        const data = {
          source_id: input.source_id,
          source_revision: sourceRevision || null,
          spreadsheet_id: EDITORIAL_SHEET,
          revision,
          admin_id: adminId,
          author_id: author.id,
          community_id: community.id,
          public_name: input.public_name,
          avatar_url: input.avatar_url,
          title: input.title,
          content: input.content,
          scheduled_at: new Date(input.scheduled_at),
          approved_at: new Date(input.approved_at),
          status: "scheduled",
        };
        const schedule = existing
          ? await tx.editorial_schedule.update({ where: { id: existing.id }, data })
          : await tx.editorial_schedule.create({ data });
        await tx.admin_activity_log.create({
          data: {
            admin_id: adminId,
            target_type: "editorial_schedule",
            target_id: schedule.id,
            domain: "communities",
            action: "schedule",
            source: "approved_spreadsheet",
            metadata: { revision, source_id: input.source_id, scheduled_at: input.scheduled_at },
          },
        });
        results.push(schedule);
      }
      return results;
    });
  }
  async list(adminId: string, afterId?: string, sourceId?: string) {
    await this.authorize(adminId);
    return this.db.editorial_schedule.findMany({
      where: {
        ...(afterId ? { id: { gt: afterId } } : {}),
        ...(sourceId ? { source_id: sourceId } : {}),
      },
      orderBy: { id: "asc" },
      take: 100,
      include: { post: { select: { id: true, community: { select: { slug: true } } } } },
    });
  }
  async cancel(adminId: string, sourceId: string, revision: string) {
    return this.transaction(async (tx) => {
      await this.authorize(adminId, tx);
      const item = await tx.editorial_schedule.findUnique({ where: { source_id: sourceId } });
      if (!item || item.revision !== revision || item.status === "published")
        throw new EditorialError("editorial_conflict");
      if (item.status === "cancelled") return item;
      const updated = await tx.editorial_schedule.update({
        where: { id: item.id },
        data: { status: "cancelled" },
      });
      await tx.admin_activity_log.create({
        data: {
          admin_id: adminId,
          target_type: "editorial_schedule",
          target_id: item.id,
          domain: "communities",
          action: "cancel_schedule",
          source: "approved_spreadsheet",
          metadata: { revision },
        },
      });
      return updated;
    });
  }
  async publishDue(
    now = new Date(),
    limit = 25,
    confirm?: (item: {
      source_id: string;
      source_revision: string | null;
      approved_at: Date;
    }) => Promise<boolean>,
  ) {
    const candidates = await this.db.editorial_schedule.findMany({
      where: { status: "scheduled", scheduled_at: { lte: now } },
      orderBy: [{ scheduled_at: "asc" }, { id: "asc" }],
      take: Math.min(100, Math.max(1, limit)),
      select: { id: true },
    });
    const published = [];
    for (const candidate of candidates) {
      const result = await this.transaction(async (tx) => {
        const rows = await tx.$queryRaw<
          { id: string }[]
        >`SELECT id FROM editorial_schedules WHERE id = ${candidate.id} AND status = 'scheduled' AND scheduled_at <= ${now} FOR UPDATE SKIP LOCKED`;
        if (!rows.length) return null;
        const item = await tx.editorial_schedule.findUniqueOrThrow({
          where: { id: candidate.id },
          include: { community: true, author: true },
        });
        const admin = await tx.admin.findFirst({
          where: {
            id: item.admin_id,
            email: EDITORIAL_EMAIL,
            active: true,
            deleted: false,
            confirmed: true,
            need_reset: false,
          },
          select: { id: true },
        });
        if (
          now.getTime() - item.scheduled_at.getTime() > MAX_PUBLICATION_DELAY_MS ||
          !admin ||
          item.author.email !== EDITORIAL_EMAIL ||
          !item.author.active ||
          item.author.deleted ||
          item.author.role !== "paciente" ||
          !item.community.active ||
          item.community.deleted
        ) {
          await tx.editorial_schedule.update({
            where: { id: item.id },
            data: { status: "blocked" },
          });
          await tx.admin_activity_log.create({
            data: {
              admin_id: item.admin_id,
              target_type: "editorial_schedule",
              target_id: item.id,
              domain: "communities",
              action: "block_schedule",
              source: "editorial_scheduler",
              metadata: {
                revision: item.revision,
                reason:
                  now.getTime() - item.scheduled_at.getTime() > MAX_PUBLICATION_DELAY_MS
                    ? "deadline_expired"
                    : "authorization_unavailable",
              },
            },
          });
          return null;
        }
        if (item.source_revision) {
          if (!confirm) throw new EditorialError("editorial_unavailable");
          if (!(await confirm(item))) {
            await tx.editorial_schedule.update({
              where: { id: item.id },
              data: { status: "cancelled" },
            });
            await tx.admin_activity_log.create({
              data: {
                admin_id: item.admin_id,
                target_type: "editorial_schedule",
                target_id: item.id,
                domain: "communities",
                action: "cancel_schedule",
                source: "approved_spreadsheet",
                metadata: { revision: item.revision, reason: "approval_revoked" },
              },
            });
            return null;
          }
        }
        // A slow external confirmation must not permit a publication beyond the recovery window.
        if (Date.now() - item.scheduled_at.getTime() > MAX_PUBLICATION_DELAY_MS)
          throw new EditorialError("editorial_unavailable");
        const post = await tx.community_post.create({
          data: {
            author_id: item.author_id,
            community_id: item.community_id,
            title: item.title,
            content: item.content,
            anonymous: isAnonymousName(item.public_name),
            status: "publicado",
            editorial_name: isAnonymousName(item.public_name) ? null : item.public_name,
            editorial_avatar: isAnonymousName(item.public_name) ? null : item.avatar_url || null,
            createdAt: now,
          },
        });
        await tx.editorial_schedule.update({
          where: { id: item.id },
          data: { status: "published", post_id: post.id, published_at: now },
        });
        await tx.admin_activity_log.create({
          data: {
            admin_id: item.admin_id,
            target_type: "editorial_schedule",
            target_id: item.id,
            domain: "communities",
            action: "publish_scheduled",
            source: "editorial_scheduler",
            metadata: { post_id: post.id, revision: item.revision },
          },
        });
        return {
          postId: post.id,
          actorId: item.author_id,
          communityId: item.community_id,
          communitySlug: item.community.slug,
        };
      });
      if (result) published.push(result);
    }
    return published;
  }
}
