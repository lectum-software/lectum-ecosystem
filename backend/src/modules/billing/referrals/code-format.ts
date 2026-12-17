import { randomInt } from "node:crypto";

export const referralCodePattern = /^(?:[A-F0-9]{16}|[A-Z]{1,6}[A-HJ-NP-Z2-9]{4})$(?![\s\S])/i;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const digits = "23456789";

export function referralCodePrefix(name: string | null | undefined) {
  return (
    name
      ?.trim()
      .split(/\s+/)[0]
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 6) || "LECTUM"
  );
}

export function generateReferralCode(name: string | null | undefined) {
  return (
    referralCodePrefix(name) +
    digits[randomInt(digits.length)] +
    Array.from({ length: 3 }, () => alphabet[randomInt(alphabet.length)]).join("")
  );
}
