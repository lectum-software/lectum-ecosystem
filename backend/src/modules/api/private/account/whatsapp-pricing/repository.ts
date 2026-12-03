import { createHash } from "node:crypto";
import prisma from "@/infra/database/prisma";

const TYPE = "whatsapp_pricing_notice";
export const PRICING_NOTICE_VERSION = "v1";
const receiptId = (userId: string) =>
  createHash("sha256").update(`${TYPE}:${PRICING_NOTICE_VERSION}:${userId}`).digest("hex");

export const getPricingNotice = async (userId: string) => ({
  acknowledged: Boolean(
    await prisma.user_background.findFirst({
      where: { id: receiptId(userId), user_id: userId, type: TYPE, deleted: false },
      select: { id: true },
    }),
  ),
});

export const acknowledgePricingNotice = async (userId: string) => {
  await prisma.user_background.upsert({
    where: { id: receiptId(userId) },
    create: {
      id: receiptId(userId),
      user_id: userId,
      type: TYPE,
      data: { version: PRICING_NOTICE_VERSION },
    },
    update: { deleted: false, deletedAt: null },
  });
  return { acknowledged: true };
};
