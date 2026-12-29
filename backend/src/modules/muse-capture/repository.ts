import { Prisma } from "@/external/generated/prisma/client";
import { campaignAttribution } from "./campaign-attribution";
import { captureEnabled, pseudonym, readCapture, safePath, type Traffic } from "./policy";
import { lockContactTicket } from "./tickets";

type Contact = { id: string | null; smoke?: boolean };
export async function canonicalContact(
  tx: Prisma.TransactionClient,
  context: {
    raw?: string;
    guestToken?: string;
    visitorId?: string;
    professionalId: string;
    actorId: string | null;
    allowed: boolean;
    traffic?: Traffic;
  },
  create: () => Promise<Contact>,
) {
  if (!context.raw) return create();
  const input = context.allowed ? readCapture(context.raw) : null;
  if (!captureEnabled()) return context.raw ? { id: null } : create();
  if (!input?.ticket_id || !context.visitorId || !context.allowed) return { id: null };
  const ticket = await lockContactTicket(
    tx,
    {
      actorId: context.actorId,
      guestToken: context.guestToken,
      visitorId: context.visitorId,
      professionalId: context.professionalId,
      sessionId: input.session_id,
    },
    input.ticket_id,
  );
  if (!ticket) return { id: null };
  if (ticket.used) return { id: ticket.contact_id, smoke: ticket.smoke };
  await tx.$executeRaw`SET LOCAL TIME ZONE 'UTC'`;
  const identity = context.actorId ? `account:${context.actorId}` : `guest:${context.visitorId}`;
  const key = pseudonym(
    JSON.stringify(["p2", ticket.id, identity, context.professionalId, input.event_id]),
  );
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key},9082))::text`;
  const prior = await tx.ai_contact_snapshot.findUnique({
    where: { event_key: key },
    select: { contact_id: true },
  });
  if (prior) return { id: prior.contact_id };
  const contact = ticket.smoke ? { id: null } : await create();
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
  const contactOrigin = contact.id
    ? await tx.contact_request.findUnique({
        where: { id: contact.id },
        select: { distribution_exposure_id: true },
      })
    : null;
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
  const snapshot = {
    contact_id: contact.id!,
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
    consent_version: ticket.consent_version,
    consent_coverage: context.actorId ? "existing_account_permission" : "verified_guest_receipt",
  };
  if (ticket.smoke) {
    await tx.$executeRaw`INSERT INTO ai_contact_smoke(ticket_id,permission_key,payload) VALUES(${ticket.id},${ticket.permission_key},${JSON.stringify({ ...snapshot, contact_id: null, traffic: "test" })}::jsonb)`;
  } else {
    await tx.ai_contact_snapshot.create({ data: snapshot });
    await tx.$executeRaw`UPDATE ai_contact_snapshot SET permission_key=${ticket.permission_key} WHERE contact_id=${contact.id}`;
    await tx.$executeRaw`UPDATE contact_requests SET muse_canonical=true WHERE id=${contact.id}`;
  }
  await tx.$executeRaw`UPDATE ai_contact_tickets SET used=true,contact_id=${contact.id} WHERE id=${ticket.id}`;
  return { ...contact, smoke: ticket.smoke };
}
