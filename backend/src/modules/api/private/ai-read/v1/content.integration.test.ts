import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomUUID } from "node:crypto";
import { test } from "node:test";
import express from "express";

test("Muse content: real catalog, complete captions, pagination and withdrawal without provider calls", {
  skip: process.env.MUSE_DB_TEST !== "true",
}, async () => {
  assert.equal(new URL(process.env.DATABASE_URL!).port, "55472");
  const { default: db } = await import("@/modules/muse-capture/database");
  const { default: router } = await import("./index");
  const { prepareDownloads } = await import("./use-cases/prepare-downloads");
  assert.deepEqual(await prepareDownloads([], {}), { enabled: false, processed: 0 });
  const suffix = randomUUID().replaceAll("-", "");
  const owner = `muse-owner-${suffix}`;
  const ids = [`muse-a-${suffix}`, `muse-b-${suffix}`];
  const credential = "muse-content-test-only-not-a-real-credential";
  const key = `content-test-${suffix}`;
  Object.assign(process.env, {
    MUSE_READ_ENABLED: "true",
    MUSE_CONTENT_KEY_ID: key,
    MUSE_CONTENT_TOKEN_HASH: createHash("sha256").update(credential).digest("hex"),
    VIDEO_CAPTIONS_ALL_ENABLED: "true",
  });
  const originalFetch = globalThis.fetch;
  let externalRequests = 0;
  globalThis.fetch = (input, init) => {
    const url = new URL(
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
    );
    if (url.hostname !== "127.0.0.1") {
      externalRequests++;
      throw new Error("outbound_disabled_in_muse_test");
    }
    return originalFetch(input, init);
  };
  const app = express();
  app.use("/muse", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", r));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const root = `http://127.0.0.1:${address.port}/muse`;
  const headers = { Authorization: `Bearer ${credential}` };
  type Body = {
    schema_version: string;
    data: {
      items: Array<Record<string, unknown>>;
      page: { next_cursor: string | null };
      item: Record<string, unknown>;
    };
  };
  const get = async (path: string) => {
    const response = await fetch(root + path, { headers });
    return { response, body: (await response.json()) as Body };
  };
  try {
    await db.user.create({
      data: {
        id: owner,
        name: "Public Professional",
        email: `${suffix}@example.invalid`,
        role: "psicologo",
        psychologist_profile: { create: { published: true, crp: "00/00000" } },
      },
    });
    for (const [i, id] of ids.entries()) {
      await db.video_asset.create({
        data: {
          id,
          owner_id: owner,
          provider_uid: suffix.slice(0, 30) + String(i).padStart(2, "0"),
          purpose: "profile_presentation",
          context_id: (
            await db.psychologist_profile.findUniqueOrThrow({ where: { user_id: owner } })
          ).id,
          status: "ready",
          mime_type: "video/mp4",
          size_bytes: 100n,
          upload_expires_at: new Date(),
          duration_seconds: 10,
        },
      });
      await db.psychologist_profile.update({
        where: { user_id: owner },
        data: { video_url: `/api/private/video-assets/${id}/playback` },
      });
    }
    // The older profile video remains as a tombstone; the currently published one is eligible.
    await db.video_caption.create({
      data: {
        asset_id: ids[1],
        state: "ready",
        revision: 1,
        cues: [
          { start: 0, end: 2, text: "Public caption" },
          { start: 2, end: 5, text: "Second segment" },
        ],
      },
    });
    const list = await get("/content/videos?limit=1");
    assert.equal(list.response.status, 200);
    assert.equal(list.body.schema_version, "1.0");
    assert.equal(list.body.data.items.length, 1);
    assert.ok(list.body.data.page.next_cursor);
    assert.equal(JSON.stringify(list.body).includes("download"), false);
    const second = await get(`/content/videos?limit=1&cursor=${list.body.data.page.next_cursor}`);
    assert.equal(second.response.status, 200);
    const detail = await get(`/content/videos/${ids[1]}`);
    assert.equal(detail.response.status, 200);
    const serialized = JSON.stringify(detail.body);
    for (const forbidden of [
      `${suffix}@example.invalid`,
      "owner_id",
      "visitor_id",
      "password",
      "cpf",
    ])
      assert.equal(serialized.includes(forbidden), false);
    assert.equal(detail.body.data.item.reuse_authorization, null);
    const transcript = detail.body.data.item.transcript as { complete: boolean; cue_count: number };
    assert.equal(transcript.complete, true);
    assert.equal(transcript.cue_count, 2);
    assert.equal((detail.body.data.item.download as { download_url: unknown }).download_url, null);
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    Object.assign(process.env, {
      CLOUDFLARE_STREAM_ENABLED: "true",
      CLOUDFLARE_STREAM_ACCOUNT_ID: "local_test",
      CLOUDFLARE_STREAM_API_TOKEN: "test-only-unused",
      CLOUDFLARE_STREAM_CUSTOMER_CODE: "local_test",
      CLOUDFLARE_STREAM_SIGNING_KEY_ID: "local_test",
      CLOUDFLARE_STREAM_WEBHOOK_SECRET: "test-only-unused",
      CLOUDFLARE_STREAM_ALLOWED_ORIGINS: "http://localhost:3000",
      CLOUDFLARE_STREAM_SIGNING_PRIVATE_KEY_BASE64: Buffer.from(
        privateKey.export({ format: "pem", type: "pkcs1" }),
      ).toString("base64"),
    });
    const { DownloadRepository } = await import("./repositories/DownloadRepository");
    const jobs = new DownloadRepository();
    const uid = `${suffix.slice(0, 30)}01`;
    const lease = await jobs.claim(ids[1], uid);
    assert.ok(lease);
    assert.equal(await jobs.claim(ids[1], uid), null);
    assert.equal(await jobs.finish(ids[1], uid, new Date(0), true, null), false);
    assert.equal(await jobs.finish(ids[1], uid, lease, true, null), true);
    const signed = await get(`/content/videos/${ids[1]}`);
    const download = signed.body.data.item.download as {
      download_url: string;
      expires_at: string;
      original: boolean;
    };
    assert.ok(
      download.download_url.startsWith("https://customer-local_test.cloudflarestream.com/"),
    );
    assert.equal(download.original, true);
    const ttl = Date.parse(download.expires_at) - Date.now();
    assert.ok(ttl > 1790000 && ttl <= 1800000);
    assert.equal((detail.body.data.item.social_sharing as { state: string }).state, "not_answered");
    await db.psychologist_profile.update({
      where: { user_id: owner },
      data: {
        social_sharing_authorized: true,
        instagram_collaboration_requested: true,
        instagram_username: "psi.exemplo",
        social_sharing_confirmed_at: new Date(),
      },
    });
    const accepted = await get(`/content/videos/${ids[1]}`);
    assert.equal(accepted.body.data.item.reuse_authorization, true);
    assert.equal(accepted.body.data.item.instagram, "psi.exemplo");
    const permittedList = await get("/content/videos?limit=1");
    await db.psychologist_profile.update({
      where: { user_id: owner },
      data: {
        social_sharing_authorized: false,
        instagram_collaboration_requested: false,
        instagram_username: null,
        social_sharing_confirmed_at: new Date(),
      },
    });
    const refused = await get(`/content/videos/${ids[1]}`);
    assert.equal(refused.body.data.item.reuse_authorization, false);
    assert.equal(refused.body.data.item.unavailable, true);
    assert.equal(refused.body.data.item.reason, "social_sharing_refused");
    assert.equal(refused.body.data.item.download, undefined);
    assert.equal(refused.body.data.item.transcript, undefined);
    assert.equal(
      (await get(`/content/videos?limit=1&cursor=${permittedList.body.data.page.next_cursor}`))
        .response.status,
      410,
    );
    const refusalList = await get("/content/videos?limit=100");
    assert.equal(
      refusalList.body.data.items.find((i) => i.video_code === ids[1])?.reuse_authorization,
      false,
    );
    await db.psychologist_profile.update({
      where: { user_id: owner },
      data: {
        social_sharing_authorized: true,
        social_sharing_confirmed_at: new Date(),
      },
    });
    const restored = await get(`/content/videos/${ids[1]}`);
    assert.equal(restored.body.data.item.reuse_authorization, true);
    assert.equal(restored.body.data.item.instagram, null);
    await db.ai_content_downloads.update({
      where: { asset_id: ids[1] },
      data: { observed_at: new Date(Date.now() - 90000000) },
    });
    assert.equal(
      (
        (await get(`/content/videos/${ids[1]}`)).body.data.item.download as {
          download_url: unknown;
        }
      ).download_url,
      null,
    );
    await db.psychologist_profile.update({ where: { user_id: owner }, data: { published: false } });
    const removed = await get(`/content/videos/${ids[1]}`);
    assert.equal(removed.body.data.item.unavailable, true);
    assert.equal(removed.body.data.item.transcript, undefined);
    assert.equal(
      (await get(`/content/videos?limit=1&cursor=${list.body.data.page.next_cursor}`)).response
        .status,
      410,
    );
    await db.video_asset.deleteMany({ where: { owner_id: owner } });
    assert.equal((await get(`/content/videos/${ids[1]}`)).body.data.item.unavailable, true);
    assert.equal(externalRequests, 0);
  } finally {
    globalThis.fetch = originalFetch;
    server.close();
    server.closeAllConnections();
    await db.user.deleteMany({ where: { id: owner } });
    await db.ai_content_downloads.deleteMany({ where: { asset_id: { in: ids } } });
    await db.ai_content_catalog.deleteMany({ where: { asset_id: { in: ids } } });
    await db.ai_read_access.deleteMany({ where: { credential_id: `content:${key}` } });
    await db.ai_read_cursors.deleteMany({
      where: { credential_id: { startsWith: `content:${key}` } },
    });
    await db.$disconnect();
  }
});
