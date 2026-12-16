import { createHash } from "node:crypto";
import type { Prisma } from "@/external/generated/prisma/client";
import { type ReferralEmailEvent, referralNotificationContent } from "./email-message";

export const referralNoticeId = (sourceId: string, kind: ReferralEmailEvent["kind"]) =>
  `referral_${createHash("sha256")
    .update(JSON.stringify([sourceId, kind]))
    .digest("hex")}`;

export async function enqueueReferralNotice(
  tx: Prisma.TransactionClient,
  input: {
    ownerId: string;
    sourceId: string;
    mode: string;
    accountId: string;
    event: ReferralEmailEvent;
  },
) {
  const owner = await tx.psychologist_profile.findUnique({
    where: { id: input.ownerId },
    select: { user_id: true },
  });
  if (!owner) throw new Error("referral_notice_owner_missing");
  const id = referralNoticeId(input.sourceId, input.event.kind);
  const message = referralNotificationContent(input.event);
  if (!message) throw new Error("invalid_referral_notice");
  // Persist events even if public URL or SMTP configuration is temporarily absent.
  await tx.notification_delivery.createMany({
    data: [
      {
        id,
        user_id: owner.user_id,
        source: "automatic",
        trigger_key: "professional_referral",
        channel: "email",
        status: "queued",
        metadata: JSON.parse(
          JSON.stringify({
            sourceId: input.sourceId,
            mode: input.mode,
            accountId: input.accountId,
            event: input.event,
          }),
        ),
      },
    ],
    skipDuplicates: true,
  });
  if (message && input.event.kind !== "first_charge_reminder") {
    await tx.notification.createMany({
      data: [
        {
          id,
          user_id: owner.user_id,
          message_key: "professional_referral",
          redirect: "/app/profissional/indicacoes",
          message_props: { title: message.title, body: message.body },
        },
      ],
      skipDuplicates: true,
    });
  }
}
