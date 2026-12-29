import { createHash, timingSafeEqual } from "node:crypto";
export const CONTACT_RETENTION_DAYS = 30;
export const CONTACT_TICKET_MS = 5 * 60_000;
export const CONTACT_PURGE_BATCH = 500;
export function captureDeadlineValid(env = process.env, now = Date.now()) {
  const end = Date.parse(env.MUSE_CONTACT_CAPTURE_UNTIL ?? "");
  return Number.isFinite(end) && now < end;
}
export function permissionKey(kind: "account" | "guest", value: string) {
  return createHash("sha256")
    .update(kind + ":" + value)
    .digest("hex");
}
export function contactCutoff(now: Date) {
  return new Date(now.getTime() - CONTACT_RETENTION_DAYS * 86400000);
}
export function smokeAuthorized(header: unknown, env = process.env) {
  // Scope and expiry are checked again against the persisted ticket at use time.
  if (env.MUSE_CONTACT_SMOKE_ENABLED !== "true" || typeof header !== "string") return false;
  if (!/^[a-zA-Z0-9_-]{32,256}$/.test(header)) return false;
  const hash = createHash("sha256").update(header).digest("hex");
  const expected = env.MUSE_CONTACT_SMOKE_TOKEN_HASH;
  return (
    !!expected &&
    /^[a-f0-9]{64}$/.test(expected) &&
    timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(expected, "hex"))
  );
}
