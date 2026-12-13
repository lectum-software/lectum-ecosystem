import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import express from "express";
import type { PrismaClient } from "@/external/generated/prisma/client";
import type { EditorialSnapshot } from "./policy";
import { EDITORIAL_SHEET } from "./policy";

export async function exerciseEditorialHttp(
  db: PrismaClient,
  admin: { id: string; email: string },
  other: { id: string; email: string },
  snapshot: EditorialSnapshot,
) {
  const previousSecret = process.env.ADMIN_JWT_SECRET;
  const previousBase = process.env.BASE;
  process.env.ADMIN_JWT_SECRET = randomBytes(48).toString("hex");
  process.env.BASE = "https://example.invalid";
  const { default: auth } = await import("@/modules/api/admin/middlewares/_auth");
  const { default: routes } = await import("@/modules/api/admin/private/editorial");
  const { signAdminJwt } = await import("@/modules/api/admin/shared/auth/jwt");
  const { default: globalDb } = await import("@/infra/database/prisma");
  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.use("/editorial", auth, routes);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/editorial`;
  const device = randomUUID();
  const tokenFor = async (account: { id: string; email: string }) => {
    const token = signAdminJwt({
      ...account,
      device_id: device,
      randomId: randomUUID(),
      type: "admin",
    });
    await db.admin_token.create({ data: { admin_id: account.id, device_id: device, token } });
    return token;
  };
  try {
    const token = await tokenFor(admin);
    const otherToken = await tokenFor(other);
    const request = async (path: string, body?: unknown, bearer = token) =>
      fetch(url + path, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          "x-device": device,
          authorization: `Bearer ${bearer}`,
          "content-type": "application/json",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    assert.equal((await fetch(`${url}/schedules`)).status, 401);
    assert.equal((await request("/schedules", undefined, otherToken)).status, 403);
    assert.equal((await request("/avatars", {}, otherToken)).status, 403);
    const post = { ...snapshot, source_id: `${snapshot.source_id}http` };
    const batch = { spreadsheet_id: EDITORIAL_SHEET, posts: [post] };
    assert.equal(
      (await request("/schedules/import", { ...batch, posts: [{ ...post, approval: "Pendente" }] }))
        .status,
      400,
    );
    assert.equal(
      (
        await request("/schedules/import", {
          ...batch,
          posts: [{ ...post, avatar_url: "https://untrusted.invalid/avatar.jpg" }],
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request("/schedules/import", {
          ...batch,
          posts: [{ ...post, editorial_name: "forged" }],
        })
      ).status,
      400,
    );
    const imported = await request("/schedules/import", batch);
    assert.equal(imported.status, 200);
    const result = (await imported.json()) as { data: { id: string; revision: string }[] };
    assert.ok(result.data[0].id);
    assert.equal((await request("/schedules/import", batch)).status, 200);
    assert.equal(
      (
        await request("/schedules/import", {
          ...batch,
          posts: [{ ...post, title: "Mudança sem nova aprovação" }],
        })
      ).status,
      409,
    );
    const listed = await request(`/schedules?source_id=${post.source_id}`);
    assert.equal(listed.status, 200);
    const listing = (await listed.json()) as {
      data: { items: { id: string; published_url: null }[]; next_cursor: null };
    };
    assert.equal(listing.data.items.length, 1);
    assert.equal(listing.data.items[0].id, result.data[0].id);
    assert.equal(listing.data.items[0].published_url, null);
    assert.equal(listing.data.next_cursor, null);
    assert.equal(
      (
        await request("/schedules/cancel", {
          source_id: post.source_id,
          revision: result.data[0].revision,
        })
      ).status,
      200,
    );
    assert.equal((await request("/schedules?after_id=")).status, 400);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.admin_token.deleteMany({
      where: { device_id: device, admin_id: { in: [admin.id, other.id] } },
    });
    await globalDb.$disconnect();
    if (previousSecret === undefined) delete process.env.ADMIN_JWT_SECRET;
    else process.env.ADMIN_JWT_SECRET = previousSecret;
    if (previousBase === undefined) delete process.env.BASE;
    else process.env.BASE = previousBase;
  }
}
