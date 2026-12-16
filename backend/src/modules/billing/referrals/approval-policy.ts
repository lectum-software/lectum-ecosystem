import type {
  professional_registry_check,
  psychologist_profile,
} from "@/external/generated/prisma/client";
import { buildCrpFromRegistryResult } from "@/utils/professional-registry";
import { referralIdentityHashes } from "./identity";

type Profile = Pick<psychologist_profile, "id" | "cpf" | "crp" | "crp_status" | "cfp_verified_at">;
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

// A status label or administrative courtesy alone is not professional approval.
export function referralProfessionalApproval(
  profile: Profile,
  checks: professional_registry_check[],
  now: Date,
) {
  if (profile.crp_status !== "aprovado" || !Number.isFinite(now.getTime())) return null;
  const identity = referralIdentityHashes(profile);
  const matches = (cpf: string | null, crp: string | null) => {
    try {
      const candidate = referralIdentityHashes({ cpf, crp });
      return candidate.cpfHash === identity.cpfHash && candidate.crpHash === identity.crpHash;
    } catch {
      return false;
    }
  };
  const eligible = checks.filter(
    (check) =>
      !check.deleted &&
      check.found &&
      check.psychologist_id === profile.id &&
      Number.isFinite(check.checked_at.getTime()) &&
      check.checked_at <= now,
  );
  const manual = eligible
    .filter(
      (check) =>
        check.provider === "manual_admin" &&
        (!profile.cfp_verified_at || check.checked_at >= profile.cfp_verified_at) &&
        matches(check.cpf, `${check.uf ?? ""}/${check.registro ?? ""}`),
    )
    .sort((a, b) => b.checked_at.getTime() - a.checked_at.getTime())[0];
  if (manual) return { source: "admin_approved" as const, reference: manual.id };
  if (!profile.cfp_verified_at || profile.cfp_verified_at > now) return null;
  for (const check of eligible) {
    const raw = record(check.raw);
    if (
      check.provider !== "infosimples" ||
      raw?.provider !== "infosimples" ||
      raw.confirmed_at !== profile.cfp_verified_at.toISOString() ||
      typeof raw.confirmed_result_key !== "string" ||
      !raw.confirmed_result_key ||
      !Array.isArray(raw.normalized_results)
    )
      continue;
    const selected = raw.normalized_results
      .map(record)
      .find((item) => item?.key === raw.confirmed_result_key);
    if (
      selected?.active !== true ||
      typeof selected.nome_regional !== "string" ||
      typeof selected.registro !== "string"
    )
      continue;
    if (
      matches(
        check.cpf,
        buildCrpFromRegistryResult({
          nome_regional: selected.nome_regional,
          registro: selected.registro,
        }),
      )
    )
      return { source: "api_approved" as const, reference: check.id };
  }
  return null;
}
