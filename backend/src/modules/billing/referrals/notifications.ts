import { z } from "zod";
import prisma from "@/infra/database/prisma";
import { isTransactionalEmailConfigured, send } from "@/modules/api/config/nodemailer/send";
import { referralEmailMessage } from "./email-message";
import { referralNoticeId } from "./notice-outbox";
import { readReferralReminder } from "./reminder-context";

const eventSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("registered") }),
  z.object({ kind: z.literal("earned") }),
  z.object({ kind: z.literal("used"), periodStart: z.coerce.date(), periodEnd: z.coerce.date() }),
  z.object({
    kind: z.literal("first_charge_reminder"),
    chargeAt: z.coerce.date(),
    amountCents: z.number().int().positive(),
    currency: z.literal("BRL"),
  }),
]);
const payloadSchema = z.object({
  sourceId: z.string().min(1).optional(),
  mode: z.enum(["test", "live"]),
  accountId: z.string().min(1),
  event: eventSchema,
});

/** SMTP has no idempotency key: ambiguous sends need review, never automatic resend. */
export async function processReferralNotices() {
  if (process.env.BILLING_REFERRAL_NOTICES_ENABLED !== "true" || !isTransactionalEmailConfigured())
    return;
  const mode = process.env.STRIPE_ENV;
  const accountId = process.env.STRIPE_ACCOUNT_ID;
  if (!["test", "live"].includes(mode ?? "") || !accountId) return;
  const scope = {
    trigger_key: "professional_referral",
    channel: "email",
    deleted: false,
    AND: [
      { metadata: { path: ["mode"], equals: mode! } },
      { metadata: { path: ["accountId"], equals: accountId } },
    ],
  };
  await prisma.notification_delivery.updateMany({
    where: { ...scope, status: "sending", updatedAt: { lt: new Date(Date.now() - 5 * 60_000) } },
    data: { status: "failed", failure_reason: "email_delivery_unknown_review_required" },
  });
  const rows = await prisma.notification_delivery.findMany({
    where: { ...scope, status: "queued" },
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  for (const row of rows) {
    const parsed = payloadSchema.safeParse(row.metadata);
    if (!parsed.success) {
      await prisma.notification_delivery.updateMany({
        where: { id: row.id, status: "queued" },
        data: { status: "failed", failure_reason: "invalid_referral_event" },
      });
      continue;
    }
    const user = await prisma.user.findFirst({
      where: {
        id: row.user_id,
        active: true,
        deleted: false,
        confirmed: true,
        account_status: "active",
      },
      select: { email: true, name: true },
    });
    if (!user?.email) {
      await prisma.notification_delivery.updateMany({
        where: { id: row.id, status: "queued" },
        data: { status: "skipped", failure_reason: "recipient_unavailable" },
      });
      continue;
    }
    if (parsed.data.event.kind === "first_charge_reminder") {
      if (process.env.BILLING_STRIPE_COLLECTION_ENABLED !== "true") continue;
      let reminder: Awaited<ReturnType<typeof readReferralReminder>>;
      try {
        reminder = parsed.data.sourceId ? await readReferralReminder(parsed.data.sourceId) : null;
      } catch {
        // Provider outages leave the event queued, without sending stale billing information.
        continue;
      }
      if (
        !reminder ||
        reminder.userId !== row.user_id ||
        row.id !== referralNoticeId(parsed.data.sourceId!, "first_charge_reminder") ||
        reminder.event.chargeAt.getTime() !== parsed.data.event.chargeAt.getTime() ||
        reminder.event.amountCents !== parsed.data.event.amountCents
      ) {
        await prisma.notification_delivery.updateMany({
          where: { id: row.id, status: "queued" },
          data: { status: "skipped", failure_reason: "referral_reminder_no_longer_due" },
        });
        continue;
      }
    }
    const message = referralEmailMessage(user.email, user.name ?? "", parsed.data.event);
    if (!message) return;
    const claim = await prisma.notification_delivery.updateMany({
      where: { id: row.id, status: "queued" },
      data: { status: "sending" },
    });
    if (!claim.count) continue;
    let sent = false;
    try {
      sent = await send({ ...message, transportTimeoutMs: 30_000 });
    } catch {
      /* Ambiguous delivery is retained for review. */
    }
    await prisma.notification_delivery.updateMany({
      where: { id: row.id, status: "sending" },
      data: {
        status: sent ? "sent" : "failed",
        sent_at: sent ? new Date() : null,
        failure_reason: sent ? null : "email_delivery_unknown_review_required",
      },
    });
  }
}
