import { isValidCpf, normalizeCpf } from "@/utils/cpf";

// Diagnosis from current records, not a reconstruction of the failed attempt.
export function referralCpfConflict(recipientCpf: string | null, ownerCpf: string | null) {
  const recipient = normalizeCpf(recipientCpf ?? "");
  const owner = normalizeCpf(ownerCpf ?? "");
  return Boolean(recipient && isValidCpf(recipient) && recipient === owner);
}
