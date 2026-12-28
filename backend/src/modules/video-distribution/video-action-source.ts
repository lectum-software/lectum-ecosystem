import type { Prisma } from "@/external/generated/prisma/client";
import type { exposureVideoLocator } from "./exposure-video-identity";

export type RecordedVideoAction = "useful" | "save" | "share" | "favoriteProfessional";
type Locator = NonNullable<ReturnType<typeof exposureVideoLocator>>;

export async function findVideoActionSource(
  tx: Prisma.TransactionClient,
  input: {
    action: RecordedVideoAction;
    actorId: string;
    locator: Locator;
    from: Date;
    until: Date;
  },
) {
  const { action, actorId, locator, from, until } = input;
  const common = { user_id: actorId, deleted: false, updatedAt: { gte: from, lte: until } };
  const select = { id: true, updatedAt: true } as const;
  if (locator.kind === "presentation") {
    if (action !== "favoriteProfessional") return null;
    const favorite = await tx.psychologist_favorite.findFirst({
      where: { ...common, psychologist_id: locator.professionalId },
      select,
    });
    return favorite
      ? {
          key: JSON.stringify([action, favorite.id, favorite.updatedAt.toISOString()]),
          occurredAt: favorite.updatedAt,
        }
      : null;
  }
  const target =
    locator.kind === "response"
      ? { reply_id: locator.replyId!, post_id: null }
      : { post_id: locator.postId, reply_id: null };
  let row: { id: string; updatedAt: Date } | null = null;
  let table = action as string;
  if (action === "useful") {
    row = await tx.post_vote.findFirst({ where: { ...common, ...target, value: 1 }, select });
  } else if (action === "save") {
    table = locator.kind === "response" ? "reply-save" : "post-save";
    row =
      locator.kind === "response"
        ? await tx.post_reply_save.findFirst({
            where: { ...common, reply_id: locator.replyId! },
            select,
          })
        : await tx.post_save.findFirst({ where: { ...common, post_id: locator.postId }, select });
  } else if (action === "favoriteProfessional") {
    row = await tx.psychologist_favorite.findFirst({
      where: { ...common, psychologist_id: locator.professionalId },
      select,
    });
  } else {
    const share = await tx.post_share.findFirst({
      where: {
        user_id: actorId,
        deleted: false,
        post_id: locator.postId,
        reply_id: locator.kind === "response" ? locator.replyId : null,
        target_type: locator.kind === "response" ? "reply" : "post",
        createdAt: { gte: from, lte: until },
      },
      select: { id: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    });
    if (share) row = { id: share.id, updatedAt: share.createdAt };
  }
  return row
    ? {
        key: JSON.stringify([table, row.id, row.updatedAt.toISOString()]),
        occurredAt: row.updatedAt,
      }
    : null;
}
