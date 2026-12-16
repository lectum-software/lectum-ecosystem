import prisma from "@/infra/database/prisma";
import { enqueueReferralNotice, referralNoticeId } from "./notice-outbox";
import { readReferralReminder } from "./reminder-context";
import { REFERRAL_DAY_MS } from "./trial-policy";

export async function processReferralReminders() {
  if (
    process.env.BILLING_REFERRALS_ENABLED !== "true" ||
    process.env.BILLING_STRIPE_COLLECTION_ENABLED !== "true" ||
    process.env.BILLING_REFERRAL_NOTICES_ENABLED !== "true"
  )
    return;
  const mode = process.env.STRIPE_ENV;
  const accountId = process.env.STRIPE_ACCOUNT_ID;
  if (!["test", "live"].includes(mode ?? "") || !accountId) return;
  const now = new Date();
  let cursor: string | undefined;
  // Keyset batches prevent already-notified trials from starving later recipients.
  while (true) {
    const rows = await prisma.professional_referral_registration.findMany({
      where: {
        gateway: "stripe",
        mode,
        account_id: accountId,
        state: "trial",
        trial_ends_at: { gt: now, lte: new Date(now.getTime() + 3 * REFERRAL_DAY_MS) },
      },
      orderBy: { id: "asc" },
      take: 100,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    for (const row of rows) {
      const existing = await prisma.notification_delivery.findUnique({
        where: { id: referralNoticeId(row.id, "first_charge_reminder") },
        select: { id: true },
      });
      if (existing) continue;
      try {
        const reminder = await readReferralReminder(row.id);
        if (!reminder) continue;
        await prisma.$transaction((tx) =>
          enqueueReferralNotice(tx, {
            ownerId: row.recipient_id,
            sourceId: row.id,
            mode: row.mode,
            accountId: row.account_id,
            event: reminder.event,
          }),
        );
      } catch {
        console.warn("[BILLING_REFERRAL] Lembrete aguardando verificacao.");
      }
    }
    if (rows.length < 100) return;
    cursor = rows[rows.length - 1].id;
  }
}
