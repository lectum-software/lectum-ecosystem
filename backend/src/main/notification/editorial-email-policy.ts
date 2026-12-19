import type { Prisma } from "@/external/generated/prisma/client";

// The durable source relation also identifies anonymous and already published posts.
export const isEditorialPostEmailSuppressed = async (
  db: Pick<Prisma.TransactionClient, "editorial_schedule">,
  postId: string,
) =>
  Boolean(
    await db.editorial_schedule.findUnique({
      where: { post_id: postId },
      select: { id: true },
    }),
  );
