import { createHash, timingSafeEqual } from "node:crypto";
import type { Domain, Principal } from "./DTOs";
import { MuseError } from "./DTOs";

export function authenticate(header: unknown, env = process.env): Principal {
  if (
    env.MUSE_READ_ENABLED !== "true" ||
    (env.MUSE_READ_UNTIL !== undefined &&
      (!Number.isFinite(Date.parse(env.MUSE_READ_UNTIL)) ||
        Date.now() >= Date.parse(env.MUSE_READ_UNTIL)))
  )
    throw new MuseError(404, "muse_unavailable");
  if (typeof header !== "string" || !/^Bearer [A-Za-z0-9_-]{32,256}$/.test(header))
    throw new MuseError(401, "muse_unauthorized");
  const digest = createHash("sha256").update(header.slice(7)).digest();
  const matches: Principal[] = [];
  for (const domain of [
    "analytics",
    "content",
    "leads",
    "feed",
    "monitoring",
    "search_terms",
  ] as const) {
    const prefix = `MUSE_${domain.toUpperCase()}`;
    const expected = env[`${prefix}_TOKEN_HASH`];
    const id = env[`${prefix}_KEY_ID`];
    if (
      expected &&
      /^[a-f0-9]{64}$/.test(expected) &&
      id &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(id) &&
      timingSafeEqual(digest, Buffer.from(expected, "hex"))
    )
      matches.push({
        domain,
        id: `${domain}:${id}`,
        binding: createHash("sha256").update(expected).digest("hex"),
      });
  }
  // A credential must never grant multiple domains by accidental reuse.
  if (matches.length !== 1) throw new MuseError(401, "muse_unauthorized");
  return matches[0];
}
export function requireDomain(principal: Principal, domain: Domain) {
  if (principal.domain !== domain) throw new MuseError(403, "muse_forbidden");
}
