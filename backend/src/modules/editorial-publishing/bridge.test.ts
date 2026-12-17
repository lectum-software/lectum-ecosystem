import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { test } from "node:test";
import sharp from "sharp";
import { bridgeMac, validateBridgeUrl, verifyBridgeResponse } from "./bridge-client";
import { validateBridgePhoto } from "./bridge-photo";

test("bridge only accepts exact Google execution URLs and signed nonce-bound responses", () => {
  const key = randomBytes(32).toString("hex");
  const payload = JSON.stringify({ ids: [] });
  const envelope = { payload, mac: bridgeMac(key, `response\nonce-a\n${payload}`) };
  assert.deepEqual(verifyBridgeResponse(key, "once-a", envelope), { ids: [] });
  assert.throws(() => verifyBridgeResponse(key, "once-b", envelope));
  assert.throws(() =>
    verifyBridgeResponse(key, "once-a", { ...envelope, payload: '{"ids":["forged"]}' }),
  );
  assert.throws(() => verifyBridgeResponse(randomBytes(32).toString("hex"), "once-a", envelope));
  assert.equal(
    validateBridgeUrl("https://script.google.com/macros/s/deployment/exec"),
    "https://script.google.com/macros/s/deployment/exec",
  );
  for (const url of [
    "http://script.google.com/macros/s/id/exec",
    "https://script.google.com.evil.invalid/macros/s/id/exec",
    "https://user:pass@script.google.com/macros/s/id/exec",
    "https://script.google.com/macros/s/id/dev",
    "https://script.google.com/macros/s/id/exec?secret=x",
    "https://127.0.0.1/macros/s/id/exec",
  ])
    assert.throws(() => validateBridgeUrl(url));
});
test("bridge avatar validates actual image bytes and the approved digest", async () => {
  const bytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: "white" } })
    .png()
    .toBuffer();
  const photo = {
    mime: "image/png" as const,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    base64: bytes.toString("base64"),
  };
  assert.deepEqual(await validateBridgePhoto(photo), bytes);
  await assert.rejects(validateBridgePhoto({ ...photo, sha256: "0".repeat(64) }));
  await assert.rejects(validateBridgePhoto({ ...photo, mime: "image/jpeg" }));
  await assert.rejects(validateBridgePhoto({ ...photo, base64: `${photo.base64}\n` }));
  const wrong = Buffer.from("not an image");
  await assert.rejects(
    validateBridgePhoto({
      ...photo,
      base64: wrong.toString("base64"),
      sha256: createHash("sha256").update(wrong).digest("hex"),
    }),
  );
});

test("bridge accepts no photo for anonymous or a named row with an empty photo link", async () => {
  const { bridgeRowSchema } = await import("./bridge-client");
  const row = {
    state: "approved",
    source_id: "anon",
    source_revision: "a".repeat(64),
    approved_at: "2026-12-16T19:00:00Z",
    scheduled_at: "2026-12-20T19:00:00Z",
    cells: [
      "anon",
      "Anônimo",
      "",
      "Título de teste",
      "Descrição de teste",
      "TDAH",
      "20/12/2026",
      "16:00",
      "America/Sao_Paulo",
    ],
    photo: null,
  };
  assert.ok(bridgeRowSchema.safeParse(row).success);
  assert.equal(
    bridgeRowSchema.safeParse({
      ...row,
      cells: row.cells.map((v, i) => (i === 1 ? "João Pedro" : v)),
    }).success,
    true,
  );
  const named = { ...row, cells: row.cells.map((v, i) => (i === 1 ? "João Pedro" : v)) };
  const linked = {
    ...named,
    cells: named.cells.map((v, i) => (i === 2 ? "https://drive.google.com/file/d/photo/view" : v)),
  };
  assert.equal(bridgeRowSchema.safeParse(linked).success, false);
  const photo = { mime: "image/png", sha256: "b".repeat(64) };
  assert.equal(bridgeRowSchema.safeParse({ ...linked, photo }).success, true);
  assert.equal(bridgeRowSchema.safeParse({ ...named, photo }).success, false);
});
