import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { resolvePublicWebUrl } from "@/utils/public-origin";
import { EditorialBridgeClient } from "./bridge-client";
import { saveBridgePhoto } from "./bridge-photo";
import { EDITORIAL_EMAIL, EditorialError, isAnonymousName, snapshotSchema } from "./policy";
import { EditorialRepository } from "./repository";
export class EditorialSheetSync {
  constructor(
    private readonly db: PrismaClient,
    private readonly bridge = new EditorialBridgeClient(),
  ) {}
  async confirm(item: { source_id: string; source_revision: string | null; approved_at: Date }) {
    const row = await this.bridge.inspect(item.source_id);
    if (row.state === "duplicate") throw new EditorialError("editorial_conflict");
    return (
      row.state === "approved" &&
      row.source_revision === item.source_revision &&
      new Date(row.approved_at).getTime() === item.approved_at.getTime()
    );
  }
  async sync() {
    const admin = await this.db.admin.findUnique({ where: { email: EDITORIAL_EMAIL } });
    const repo = new EditorialRepository(this.db);
    await repo.authorize(admin?.id || "");
    const adminId = admin!.id;
    const list = z
      .object({ ids: z.array(z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/)).max(300) })
      .strict()
      .parse(await this.bridge.call({ op: "list" }));
    if (new Set(list.ids).size !== list.ids.length) throw new EditorialError("editorial_conflict");
    const managed = await this.db.editorial_schedule.findMany({
      where: { source_revision: { not: null } },
      orderBy: { id: "asc" },
      take: 301,
    });
    if (managed.length > 300) throw new EditorialError("editorial_unavailable");
    for (const item of managed) {
      if (item.status === "blocked") {
        const current = await this.bridge.inspect(item.source_id);
        if (
          current.state === "approved" &&
          current.source_revision !== item.source_revision &&
          new Date(current.scheduled_at) > new Date()
        )
          await repo.cancel(adminId, item.source_id, item.revision);
      }
      if (item.status === "scheduled" && !(await this.confirm(item)))
        await repo.cancel(adminId, item.source_id, item.revision);
    }
    let imported = 0;
    for (const id of list.ids) {
      if (imported >= 10) break;
      const row = await this.bridge.inspect(id);
      if (row.state !== "approved") continue;
      const existing = await this.db.editorial_schedule.findUnique({ where: { source_id: id } });
      if (existing && existing.source_revision === null)
        throw new EditorialError("editorial_conflict");
      if (existing && existing.status !== "cancelled") continue;
      if (new Date(row.scheduled_at) <= new Date()) continue;
      const communities = await this.db.community.findMany({
        where: {
          active: true,
          deleted: false,
          OR: [{ slug: row.cells[5] }, { name: row.cells[5] }],
        },
        select: { slug: true },
        take: 2,
      });
      if (communities.length !== 1) throw new EditorialError("editorial_invalid");
      const withPhoto = await this.bridge.inspect(id, true);
      if (
        withPhoto.state !== "approved" ||
        withPhoto.source_revision !== row.source_revision ||
        withPhoto.approved_at !== row.approved_at
      )
        throw new EditorialError("editorial_conflict");
      const anonymous = isAnonymousName(row.cells[1]);
      if (!anonymous && !withPhoto.photo) throw new EditorialError("editorial_invalid");
      const avatar = anonymous ? "" : await saveBridgePhoto(withPhoto.photo!);
      const input = snapshotSchema.parse({
        source_id: id,
        approval: "Aprovado",
        approved_at: row.approved_at,
        replaces_revision: existing?.revision,
        public_name: row.cells[1],
        avatar_url: avatar,
        title: row.cells[3],
        content: row.cells[4],
        community_slug: communities[0].slug,
        scheduled_at: row.scheduled_at,
        timezone: row.cells[8],
      });
      if (
        !(await this.confirm({
          source_id: id,
          source_revision: row.source_revision,
          approved_at: new Date(row.approved_at),
        }))
      )
        throw new EditorialError("editorial_conflict");
      await repo.import(adminId, [input], new Date(), row.source_revision);
      imported++;
    }
    await this.report();
  }
  async report() {
    const items = await this.db.editorial_schedule.findMany({
      where: { source_revision: { not: null } },
      take: 301,
      orderBy: { id: "asc" },
      include: { post: { select: { id: true, community: { select: { slug: true } } } } },
    });
    if (items.length > 300) throw new EditorialError("editorial_unavailable");
    if (!items.length) return;
    await this.bridge.call({
      op: "result",
      items: items.map((item) => ({
        source_id: item.source_id,
        source_revision: item.source_revision,
        status: item.status,
        published_url: item.post
          ? resolvePublicWebUrl(
              `/comunidades/${item.post.community.slug}/publicacao/${item.post.id}`,
            )
          : null,
      })),
    });
  }
}
