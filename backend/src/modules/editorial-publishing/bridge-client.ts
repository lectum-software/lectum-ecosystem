import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { EditorialError, isAnonymousName } from "./policy";

const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const bridgeRowSchema = z
  .object({
    state: z.literal("approved"),
    source_id: z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/),
    source_revision: hash,
    approved_at: z.iso.datetime({ offset: true }),
    scheduled_at: z.iso.datetime({ offset: true }),
    cells: z.array(z.string().max(10000)).length(9),
    photo: z
      .object({
        sha256: hash,
        mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
        base64: z.string().max(6990510).optional(),
      })
      .strict()
      .nullable(),
  })
  .strict()
  .refine(
    (row) =>
      isAnonymousName(row.cells[1]) ||
      (row.cells[2].trim() === "" ? row.photo === null : row.photo !== null),
  );
export type BridgeRow = z.infer<typeof bridgeRowSchema>;
export const inspectSchema = z.union([
  bridgeRowSchema,
  z.object({ state: z.enum(["pending", "missing", "duplicate"]) }).strict(),
]);
export const bridgeEnabled = () => process.env.EDITORIAL_BRIDGE_ENABLED === "true";
export const bridgeMac = (key: string, value: string) =>
  createHmac("sha256", key).update(value).digest("hex");
export const validateBridgeUrl = (raw: string) => {
  const url = new URL(raw);
  if (
    url.origin !== "https://script.google.com" ||
    url.username ||
    url.password ||
    !/^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname) ||
    url.search ||
    url.hash
  )
    throw new EditorialError("editorial_unavailable");
  return url.toString();
};
export const verifyBridgeResponse = (key: string, nonce: string, value: unknown) => {
  const envelope = z
    .object({ payload: z.string().max(7600000), mac: hash })
    .strict()
    .parse(value);
  const expected = bridgeMac(key, `response\n${nonce}\n${envelope.payload}`);
  if (!timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(envelope.mac, "hex")))
    throw new EditorialError("editorial_forbidden");
  const result = JSON.parse(envelope.payload);
  if (result?.error) throw new EditorialError("editorial_unavailable");
  return result as unknown;
};
const readLimited = async (response: Response) => {
  if (!response.ok || !response.body) throw new EditorialError("editorial_unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.length;
      if (length > 7800000) throw new EditorialError("editorial_unavailable");
      chunks.push(chunk.value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } finally {
    await reader.cancel().catch(() => undefined);
  }
};
export class EditorialBridgeClient {
  async call(input: Record<string, unknown>): Promise<unknown> {
    const key = process.env.EDITORIAL_BRIDGE_SECRET || "";
    if (!bridgeEnabled() || !/^[a-f0-9]{64}$/.test(key))
      throw new EditorialError("editorial_unavailable");
    const url = validateBridgeUrl(process.env.EDITORIAL_BRIDGE_URL || "");
    const nonce = randomUUID();
    const timestamp = Date.now();
    const payload = JSON.stringify(input);
    const mac = bridgeMac(key, `request\n${timestamp}\n${nonce}\n${payload}`);
    const signal = AbortSignal.timeout(15000);
    let response = await fetch(url, {
      method: "POST",
      redirect: "manual",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timestamp, nonce, payload, mac }),
    });
    // ContentService redirects to a one-use Google result URL. Never forward the signed POST body.
    if (response.status === 302 || response.status === 303) {
      const redirect = new URL(response.headers.get("location") || "");
      if (
        redirect.origin !== "https://script.googleusercontent.com" ||
        redirect.username ||
        redirect.password ||
        redirect.hash
      )
        throw new EditorialError("editorial_unavailable");
      await response.body?.cancel();
      response = await fetch(redirect, { method: "GET", redirect: "error", signal });
    }
    return verifyBridgeResponse(key, nonce, await readLimited(response));
  }
  async inspect(sourceId: string, photo = false) {
    return inspectSchema.parse(await this.call({ op: "inspect", source_id: sourceId, photo }));
  }
}
