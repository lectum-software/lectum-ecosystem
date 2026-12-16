import { createHmac } from "node:crypto";
import { isValidCpf, normalizeCpf } from "@/utils/cpf";
import { parseStoredCrp } from "@/utils/professional-registry";

export class ReferralIdentityError extends Error {
  constructor() {
    super("referral_identity_unavailable");
  }
}

// This key is separate from JWT/Stripe credentials and must remain stable for lifetime uniqueness.
export function referralIdentityHashes(
  profile: { cpf: string | null; crp: string | null },
  secret = process.env.BILLING_REFERRAL_IDENTITY_KEY,
) {
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) throw new ReferralIdentityError();
  const rawCpf = profile.cpf?.trim() ?? "";
  const cpf = normalizeCpf(rawCpf);
  const { crp_region, crp_number } = parseStoredCrp(profile.crp);
  const region = crp_region
    ?.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  const match = region?.match(
    /^(?:CRP[ -]?)?(\d{1,2})(?:(?:a|ª|º)?\s*Regiao(?:\s*-\s*[A-Z]{2}(?:\/[A-Z]{2})*)?)?$/i,
  );
  if (
    !/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(rawCpf) ||
    !cpf ||
    !isValidCpf(cpf) ||
    !match ||
    Number(match[1]) < 1 ||
    !crp_number ||
    !/^\d{1,12}$/.test(crp_number)
  )
    throw new ReferralIdentityError();
  // Numeric canonicalization is only for anti-reuse hashes, never for displayed/stored CRP.
  const crp = `${Number(match[1])}/${crp_number.replace(/^0+(?=\d)/, "")}`;
  const digest = (kind: string, value: string) =>
    createHmac("sha256", Buffer.from(secret, "hex"))
      .update(JSON.stringify(["lectum-referral-identity-v1", kind, value]))
      .digest("hex");
  return { cpfHash: digest("cpf", cpf), crpHash: digest("crp", crp) };
}
