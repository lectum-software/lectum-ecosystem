import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";

const uniqueStrings = (values: string[]) => [...new Set(values.filter(Boolean))];

export const getPostIdsWithPsychologistReplies = async (
  postIds: string[],
  mediaType?: "video",
  db: Pick<Prisma.TransactionClient, "post_reply"> = prisma,
) => {
  const ids = uniqueStrings(postIds);
  if (ids.length === 0) return new Set<string>();

  const replies = await db.post_reply.findMany({
    where: {
      deleted: false,
      ...(mediaType ? { media_type: mediaType } : {}),
      post_id: {
        in: ids,
      },
      author: {
        role: "psicologo",
      },
    },
    distinct: ["post_id"],
    select: {
      post_id: true,
    },
  });

  return new Set(replies.map((reply) => reply.post_id));
};
