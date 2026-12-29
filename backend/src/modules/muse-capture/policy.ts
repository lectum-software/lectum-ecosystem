import { createHmac } from "node:crypto";
import { z } from "zod";
import { captureDeadlineValid } from "./lifecycle-policy";
export const captureSchema = z
  .object({
    event_id: z.uuid(),
    ticket_id: z.uuid().optional(),
    session_id: z.string().regex(/^[A-Za-z0-9._:-]{8,128}$/),
    path: z.string().max(512),
    click_ids: z
      .object({ gclid: z.boolean(), gbraid: z.boolean(), wbraid: z.boolean(), fbclid: z.boolean() })
      .strict()
      .nullable(),
  })
  .strict();
export type CaptureInput = z.infer<typeof captureSchema>;
export type Traffic = "internal" | "known_bot" | "test" | "unclassified";
export function captureEnabled(env = process.env) {
  return (
    env.MUSE_CONTACT_CAPTURE_ENABLED === "true" &&
    captureDeadlineValid(env) &&
    (env.MUSE_CAPTURE_PSEUDONYM_KEY?.length ?? 0) >= 32
  );
}
export function readCapture(raw: unknown) {
  if (!captureEnabled() || typeof raw !== "string" || raw.length > 2048) return null;
  try {
    const result = captureSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
export function pseudonym(value: string) {
  const key = process.env.MUSE_CAPTURE_PSEUDONYM_KEY;
  if (!key || key.length < 32) throw new Error("muse_capture_disabled");
  return createHmac("sha256", key).update(value).digest("hex");
}
export function safePath(raw: string | null | undefined) {
  if (!raw) return null;
  try {
    const path = new URL(raw, "https://lectum.invalid").pathname;
    // Fixed public route taxonomy only: arbitrary path segments can contain personal text.
    if (
      [
        "/",
        "/psicologos",
        "/comunidades",
        "/psicologos/:id",
        "/comunidades/:slug",
        "/comunidades/:slug/publicacao/:id",
      ].includes(path)
    )
      return path;
    if (/^\/psicologos\/[a-z0-9_-]{8,128}$/i.test(path)) return "/psicologos/:id";
    if (/^\/comunidades\/[a-z0-9_-]{1,120}(\/publicacao\/[a-z0-9_-]{8,128})?$/i.test(path))
      return path.includes("/publicacao/")
        ? "/comunidades/:slug/publicacao/:id"
        : "/comunidades/:slug";
    return null;
  } catch {
    return null;
  }
}
export function classifyTraffic(userAgent: unknown, internal: boolean, env = process.env): Traffic {
  if (env.NODE_ENV !== "production") return "test";
  if (internal) return "internal";
  if (
    typeof userAgent === "string" &&
    /googlebot|bingbot|facebookexternalhit|headlesschrome|uptimerobot/i.test(userAgent)
  )
    return "known_bot";
  return "unclassified";
}
