import type { Prisma } from "@/external/generated/prisma/client";
import { attributionTokenHash } from "@/modules/marketing/attribution-repository";
import { MARKETING_CONSENT_POLICY } from "@/modules/marketing/consent-policy";
import { permissionKey } from "./lifecycle-policy";
export type Permission = {
  kind: "account" | "guest";
  source: string;
  key: string;
  version: string;
  revision: number;
};
// Row SHARE locks serialize capture with revocation UPDATE/DELETE. Revocation removes
// both tickets and past snapshots in the same DB transaction through additive triggers.
export async function contactPermission(
  tx: Prisma.TransactionClient,
  actor: string | null,
  guest: string | undefined,
): Promise<Permission | null> {
  const version = MARKETING_CONSENT_POLICY.documentVersion;
  if (!version) return null;
  if (actor) {
    const rows = await tx.$queryRaw<
      Array<{ revision: number; document_version: string }>
    >`SELECT revision,document_version FROM marketing_consents WHERE user_id=${actor}
        AND revoked_at IS NULL AND granted_at IS NOT NULL AND expires_at>clock_timestamp()
        AND document_version=${version} FOR SHARE`;
    return rows[0]
      ? {
          kind: "account",
          source: actor,
          key: permissionKey("account", actor),
          version,
          revision: rows[0].revision,
        }
      : null;
  }
  if (!guest || !/^[a-f0-9]{64}$/.test(guest)) return null;
  const hash = attributionTokenHash(guest);
  const rows = await tx.$queryRaw<
    Array<{ token_hash: string }>
  >`SELECT token_hash FROM marketing_guest_attributions WHERE token_hash=${hash}
      AND NOT revoked AND NOT claimed AND expires_at>clock_timestamp()
      AND document_version=${version} FOR SHARE`;
  return rows[0]
    ? { kind: "guest", source: hash, key: permissionKey("guest", hash), version, revision: 0 }
    : null;
}
