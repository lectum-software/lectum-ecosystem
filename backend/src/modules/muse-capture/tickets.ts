import { randomUUID } from "node:crypto";
import type { Prisma } from "@/external/generated/prisma/client";
import { CONTACT_TICKET_MS } from "./lifecycle-policy";
import { contactPermission } from "./permission";
import { captureEnabled, pseudonym } from "./policy";
export type ContactIdentity = {
  actorId: string | null;
  guestToken?: string;
  visitorId: string;
  professionalId: string;
  sessionId: string;
};
export type ContactTicket = {
  id: string;
  permission_key: string;
  consent_version: string;
  smoke: boolean;
  contact_id: string | null;
  used: boolean;
};
export async function issueContactTicket(
  tx: Prisma.TransactionClient,
  identity: ContactIdentity,
  smoke = false,
) {
  if (!captureEnabled()) return null;
  const permission = await contactPermission(tx, identity.actorId, identity.guestToken);
  if (!permission) return null;
  const enabled = await tx.$queryRaw<Array<{ id: number }>>`SELECT id FROM ai_contact_control
    WHERE id=1 AND enabled AND enabled_until>clock_timestamp() FOR SHARE`;
  if (!enabled.length) return null;
  const id = randomUUID();
  const expires = new Date(Date.now() + CONTACT_TICKET_MS);
  await tx.$executeRaw`INSERT INTO ai_contact_tickets
    (id,professional_id,session_key,visitor_key,permission_key,consent_version,smoke,expires_at)
    VALUES(${id},${identity.professionalId},${pseudonym(JSON.stringify([identity.visitorId, identity.sessionId]))},
      ${pseudonym(identity.visitorId)},${permission.key},${permission.version},${smoke},${expires})`;
  return { ticket_id: id, expires_at: expires.toISOString(), smoke };
}
export async function lockContactTicket(
  tx: Prisma.TransactionClient,
  identity: ContactIdentity,
  id: string,
): Promise<ContactTicket | null> {
  if (!captureEnabled()) return null;
  const permission = await contactPermission(tx, identity.actorId, identity.guestToken);
  if (!permission) return null;
  const enabled = await tx.$queryRaw<Array<{ id: number }>>`SELECT id FROM ai_contact_control
    WHERE id=1 AND enabled AND enabled_until>clock_timestamp() FOR SHARE`;
  if (!enabled.length) return null;
  const rows = await tx.$queryRaw<
    ContactTicket[]
  >`SELECT id,permission_key,consent_version,smoke,contact_id,used FROM ai_contact_tickets
    WHERE id=${id} AND professional_id=${identity.professionalId}
    AND permission_key=${permission.key} AND consent_version=${permission.version}
    AND session_key=${pseudonym(JSON.stringify([identity.visitorId, identity.sessionId]))}
    AND visitor_key=${pseudonym(identity.visitorId)} AND expires_at>clock_timestamp() FOR UPDATE`;
  return rows[0] ?? null;
}
