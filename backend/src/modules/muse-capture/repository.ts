import { Prisma } from "@/external/generated/prisma/client";

import { campaignAttribution } from "./campaign-attribution";
import { captureEnabled, pseudonym, readCapture, safePath, type Traffic } from "./policy";

type Contact = { id: string };
export async function canonicalContact(
  tx: Prisma.TransactionClient,
  context: {
    raw?: string;
    visitorId?: string;
    professionalId: string;
    actorId: string | null;
    allowed: boolean;
    traffic?: Traffic;
  },
  create: () => Promise<Contact>,
) {
  const input = context.allowed ? readCapture(context.raw) : null;
  if (!captureEnabled() || !input || !context.visitorId) return create();
  await tx.$executeRaw`SET LOCAL TIME ZONE 'UTC'`;
  const identity = context.actorId ? `account:${context.actorId}` : `guest:${context.visitorId}`;
  const key = pseudonym(JSON.stringify([identity, context.professionalId, input.event_id]));
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key},9082))::text`;
  const prior = await tx.ai_contact_snapshot.findUnique({
    where: { event_key: key },
    select: { contact_id: true },
  });
  if (prior) return { id: prior.contact_id };
  const contact = await create();
  const entry = await tx.page_view_event.findFirst({
    where: {
      visitor_id: context.visitorId,
      session_id: input.session_id,
      is_entry: true,
      deleted: false,
      occurred_at: { lte: new Date() },
    },
    orderBy: [{ occurred_at: "asc" }, { id: "asc" }],
    select: {
      utm_source: true,
      utm_medium: true,
      utm_campaign: true,
      utm_content: true,
      utm_term: true,
      entry_path: true,
      referrer_host: true,
    },
  });
  const session = await tx.visitor_session.findUnique({
    where: {
      visitor_id_session_id: {
        visitor_id: context.visitorId,
        session_id: input.session_id,
      },
    },
    select: { device_type: true },
  });
  const campaigns = campaignAttribution(entry);
  const contactOrigin = await tx.contact_request.findUnique({
    where: { id: contact.id },
    select: { distribution_exposure_id: true },
  });
  const exposure = contactOrigin?.distribution_exposure_id
    ? await tx.distribution_video_exposure.findUnique({
        where: { id: contactOrigin.distribution_exposure_id },
        select: { context_key: true, professional_id: true, id: true },
      })
    : null;
  const delivery =
    exposure?.professional_id === context.professionalId
      ? await tx.muse_video_delivery.findUnique({
          where: { exposure_id: exposure.id },
          select: { video_asset_id: true, community_slug: true, surface: true },
        })
      : null;
  const consent = context.actorId
    ? await tx.marketing_consent.findUnique({
        where: { user_id: context.actorId },
        select: { document_version: true },
      })
    : null;
  await tx.ai_contact_snapshot.create({
    data: {
      contact_id: contact.id,
      event_key: key,
      professional_id: context.professionalId,
      session_key: pseudonym(JSON.stringify([context.visitorId, input.session_id])),
      visitor_key: pseudonym(context.visitorId),
      page: safePath(input.path),
      attribution: {
        ...campaigns,
        delivery_context: delivery
          ? {
              video_code: delivery.video_asset_id,
              community: delivery.community_slug,
              surface: delivery.surface,
              theme: null,
              source: "persisted_delivery_exposure_link",
            }
          : null,
        entry_path: safePath(entry?.entry_path),
        referrer_host:
          entry?.referrer_host &&
          /^(www\.)?(google\.com(\.br)?|instagram\.com|facebook\.com|bing\.com)$/.test(
            entry.referrer_host,
          )
            ? entry.referrer_host
            : null,
        model: entry ? "observed_session_entry" : "unavailable",
      },
      click_ids: input.click_ids ?? Prisma.JsonNull,
      context: exposure?.context_key ?? null,
      device_type: ["mobile", "tablet", "desktop"].includes(session?.device_type ?? "")
        ? session!.device_type
        : "unknown",
      traffic: context.traffic ?? "unclassified",
      consent_version: consent?.document_version ?? null,
      consent_coverage: context.actorId
        ? "existing_account_permission"
        : "client_asserted_guest_permission",
    },
  });
  return contact;
}
