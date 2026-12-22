import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import express from "express";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import { distributionFeedFlowRoutes } from "@/modules/api/private/community/feed-flow";
import type { FeedStateContext } from "./feed-state-repository";

const responseSchema = z.object({
  status: z.enum(["ready", "exhausted"]),
  stateId: z.string().uuid(),
  videos: z.array(
    z
      .object({
        kind: z.enum(["original", "response", "presentation"]),
        professionalId: z.string(),
        postId: z.string().nullable(),
        presentation: z.object({ author: z.object({ id: z.string() }) }).optional(),
      })
      .passthrough(),
  ),
});

export async function assertPresentationFeedHttp(
  db: PrismaClient,
  activationId: string,
  visitorId: string,
  stateId: string,
  context: FeedStateContext,
  professionalId: string,
) {
  const sessionId = randomUUID();
  const flags = [
    "VIDEO_DISTRIBUTION_FEED_ENABLED",
    "VIDEO_DISTRIBUTION_EXPOSURES_ENABLED",
    "VIDEO_DISTRIBUTION_RESULTS_ENABLED",
  ];
  const oldFlags = flags.map((key) => process.env[key]);
  const app = express();
  app.use(express.json());
  app.use("/feed", optionalAuth, distributionFeedFlowRoutes(db, activationId));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    for (const flag of flags) process.env[flag] = "true";
    await db.visitor_session.create({ data: { visitor_id: visitorId, session_id: sessionId } });
    for (const query of [
      "",
      "?presentation=v1",
      "?presentation=v2",
      "?presentation=v1&presentation=v1",
    ]) {
      const response = await fetch(
        `http://127.0.0.1:${(server.address() as AddressInfo).port}/feed${query}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "resume",
            stateId,
            visitor_id: visitorId,
            session_id: sessionId,
            measurement_allowed: true,
            context: context.surface === "home" ? { surface: "home" } : context,
          }),
          signal: AbortSignal.timeout(15000),
        },
      );
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const body = responseSchema.parse(await response.json());
      assert.ok(body.status === "ready" || body.status === "exhausted");
      assert.equal(body.stateId, stateId);
      const introduction = body.videos.find(
        (video: { kind: string }) => video.kind === "presentation",
      );
      assert.equal(Boolean(introduction), query === "?presentation=v1");
      if (introduction) {
        assert.equal(introduction.professionalId, professionalId);
        assert.equal(introduction.presentation?.author.id, professionalId);
        assert.equal(introduction.postId, null);
        assert.equal("post" in introduction, false);
      }
    }
  } finally {
    server.close();
    await once(server, "close");
    for (const [index, key] of flags.entries()) {
      if (oldFlags[index] === undefined) delete process.env[key];
      else process.env[key] = oldFlags[index];
    }
    await db.visitor_session.deleteMany({
      where: { visitor_id: visitorId, session_id: sessionId },
    });
  }
}
