import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import express from "express";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { authenticateUserSession, requireReadyAccount } from "@/modules/api/middlewares/_auth";
import { generateToken } from "@/modules/api/middlewares/_auth/utils/generateToken";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import contentPreferences from "@/modules/api/private/account/content-preferences";
import {
  HIDDEN_PROFESSIONAL_TYPE,
  HiddenProfessionalsRepository,
} from "@/modules/api/private/account/content-preferences/hidden-professionals";
import { HIDDEN_THEME_TYPE } from "@/modules/api/private/account/content-preferences/hidden-themes";
import {
  CONTENT_PREFERENCE_TYPE,
  readThemePreferences,
  saveThemePreferences,
} from "@/modules/api/private/account/content-preferences/repository";
import { distributionFeedFlowRoutes } from "@/modules/api/private/community/feed-flow";
import { MARKETING_CONSENT_POLICY } from "@/modules/marketing/consent-policy";
import { DistributionProfileEntries } from "./profile-entry-service";

const delivery = z.object({
  status: z.string(),
  revision: z.number().optional(),
  videos: z.array(z.object({ professionalId: z.string(), exposureId: z.string() })).optional(),
});

export async function testHiddenProfessionals(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  professionals: string[],
  communitySlug: string,
) {
  const users = [randomUUID(), randomUUID()];
  const deviceId = randomUUID();
  const visitorId = randomUUID();
  const sessionId = randomUUID();
  const tokens = users.map((id) =>
    generateToken({ id, email: `${id}@example.invalid` }, "user", deviceId),
  );
  const repository = new HiddenProfessionalsRepository(db);
  const profiles = new DistributionProfileEntries(db, activationId);
  const flags = [
    "VIDEO_DISTRIBUTION_FEED_ENABLED",
    "VIDEO_DISTRIBUTION_EXPOSURES_ENABLED",
    "VIDEO_DISTRIBUTION_RESULTS_ENABLED",
  ];
  const previousFlags = flags.map((flag) => process.env[flag]);
  const app = express();
  app.use(express.json());
  app.use("/preferences", authenticateUserSession, requireReadyAccount, contentPreferences);
  app.use("/feed", optionalAuth, distributionFeedFlowRoutes(db, activationId));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, data?: unknown, account: number | null = 0) =>
    fetch(origin + path, {
      method: data === undefined ? "GET" : path === "/feed" ? "POST" : "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(account === null
          ? {}
          : { authorization: `Bearer ${tokens[account]}`, "x-device": deviceId }),
      },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
      signal: AbortSignal.timeout(15000),
    });
  const change = async (professionalId: string, hidden: boolean, account = 0) => {
    const response = await request(
      "/preferences/hidden-professionals",
      { professionalId, hidden },
      account,
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
  };
  const read = async (account = 0) => {
    const response = await request("/preferences/hidden-professionals", undefined, account);
    assert.equal(response.status, 200);
    return z
      .object({ data: z.object({ professionalIds: z.array(z.string()) }) })
      .parse(await response.json()).data.professionalIds;
  };
  const flow = async (data: Record<string, unknown>, account: number | null = 0) => {
    const response = await request(
      "/feed",
      {
        visitor_id: visitorId,
        session_id: sessionId,
        measurement_allowed: true,
        context: { surface: "home" },
        ...data,
      },
      account,
    );
    assert.equal(response.status, 200);
    return delivery.parse(await response.json());
  };
  try {
    flags.forEach((flag) => {
      process.env[flag] = "true";
    });
    for (const [index, id] of users.entries()) {
      await db.user.create({
        data: {
          id,
          email: `${id}@example.invalid`,
          name: "Preferences QA",
          role: "paciente",
          confirmed: true,
        },
      });
      await db.user_token.create({
        data: { user_id: id, device_id: deviceId, token: tokens[index] },
      });
      await db.marketing_consent.create({
        data: {
          user_id: id,
          revision: 1,
          document_version: MARKETING_CONSENT_POLICY.documentVersion,
          granted_at: new Date(Date.now() - 1000),
          expires_at: new Date(Date.now() + 3600000),
        },
      });
    }
    await db.visitor_session.create({ data: { visitor_id: visitorId, session_id: sessionId } });
    await t.test(
      "contextual theme acceptance is additive, concurrent and account-owned",
      async () => {
        const themes = await Promise.all(
          [0, 1, 2].map(() =>
            db.community.create({ data: { slug: `qa-theme-${randomUUID()}`, name: "Theme QA" } }),
          ),
        );
        const path = "/preferences/theme-interest";
        const ids = themes.map((theme) => theme.id);
        const accept = (communityId: string, account: number | null = 0) =>
          request(path, { communityId }, account);
        const consentBefore = await db.marketing_consent.findMany({ where: { user_id: users[0] } });
        try {
          assert.equal((await accept(ids[0], null)).status, 401);
          for (const invalid of [
            {},
            { communityId: "" },
            { communityId: [] },
            { communityId: ids[0], userId: users[1] },
            { communityId: ids[0], action: "skip" },
          ]) {
            assert.equal((await request(path, invalid)).status, 400);
          }
          // Simultaneous first choices also exercise the absent-row creation race.
          const first = await Promise.all([accept(ids[0]), accept(ids[1])]);
          assert.deepEqual(
            first.map((response) => response.status),
            [200, 200],
          );
          const repeated = await Promise.all([accept(ids[0]), accept(ids[2])]);
          assert.deepEqual(
            repeated.map((response) => response.status),
            [200, 200],
          );
          assert.match(repeated[0].headers.get("cache-control") ?? "", /no-store/);
          assert.deepEqual(
            new Set((await readThemePreferences(users[0])).communityIds),
            new Set(ids),
          );
          assert.deepEqual(await readThemePreferences(users[1]), {
            action: "unselected",
            communityIds: [],
          });
          assert.equal(await db.community_member.count({ where: { user_id: users[0] } }), 0);
          assert.deepEqual(
            await db.marketing_consent.findMany({ where: { user_id: users[0] } }),
            consentBefore,
          );
          assert.equal((await accept(randomUUID())).status, 409);
          await db.community.update({ where: { id: ids[1] }, data: { active: false } });
          assert.equal((await accept(ids[1])).status, 409);
          await db.community.update({ where: { id: ids[2] }, data: { deleted: true } });
          assert.equal((await accept(ids[2])).status, 409);
          assert.deepEqual(
            new Set((await readThemePreferences(users[0])).communityIds),
            new Set(ids),
          );
          await saveThemePreferences(users[1], { action: "skip", communityIds: [] });
          assert.equal((await accept(ids[0], 1)).status, 200);
          assert.deepEqual(await readThemePreferences(users[1]), {
            action: "select",
            communityIds: [ids[0]],
          });
          await saveThemePreferences(users[0], { action: "skip", communityIds: [] });
          assert.deepEqual(
            new Set((await readThemePreferences(users[0])).communityIds),
            new Set(ids),
          );
        } finally {
          await db.user_background.deleteMany({
            where: { user_id: { in: users }, type: CONTENT_PREFERENCE_TYPE },
          });
          await db.community.deleteMany({ where: { id: { in: ids } } });
        }
      },
    );
    await t.test(
      "home consumes authenticated themes without changing community scope or another account",
      async () => {
        const original = await db.community.findUniqueOrThrow({ where: { slug: communitySlug } });
        const theme = await db.community.create({
          data: { slug: `qa-theme-${randomUUID()}`, name: "Theme preference QA" },
        });
        try {
          await db.community_post.updateMany({
            where: { author_id: professionals[1], community_id: original.id },
            data: { community_id: theme.id },
          });
          await db.video_asset.updateMany({
            where: { owner_id: professionals[1], context_id: communitySlug },
            data: { context_id: theme.slug },
          });
          const saved = await request("/preferences", {
            action: "select",
            communityIds: [theme.id],
          });
          assert.equal(saved.status, 200);
          const selectedStateId = randomUUID();
          const selected = await flow({ action: "start", stateId: selectedStateId });
          assert.deepEqual(
            selected.videos?.map((video) => video.professionalId),
            [...professionals].reverse(),
          );
          assert.equal(
            (await request("/preferences/hidden-themes", { communityId: theme.id, hidden: true }))
              .status,
            200,
          );
          const hiddenResume = await flow({ action: "resume", stateId: selectedStateId });
          assert.deepEqual(
            hiddenResume.videos?.map((video) => video.professionalId),
            [professionals[0]],
          );
          const hiddenStart = await flow({ action: "start", stateId: randomUUID() });
          assert.deepEqual(
            hiddenStart.videos?.map((video) => video.professionalId),
            [professionals[0]],
          );
          const directTheme = await flow({
            action: "start",
            stateId: randomUUID(),
            context: { surface: "community", communitySlug: theme.slug },
          });
          assert.deepEqual(
            directTheme.videos?.map((video) => video.professionalId),
            [professionals[1]],
          );
          const other = await flow({ action: "start", stateId: randomUUID() }, 1);
          assert.deepEqual(
            other.videos?.map((video) => video.professionalId),
            professionals,
          );
          const guest = await flow(
            {
              action: "start",
              stateId: randomUUID(),
              themeCommunityIds: [theme.id],
            },
            null,
          );
          assert.deepEqual(
            guest.videos?.map((video) => video.professionalId),
            [...professionals].reverse(),
          );
          const accountIgnoresGuest = await flow(
            {
              action: "start",
              stateId: randomUUID(),
              themeCommunityIds: [theme.id],
            },
            1,
          );
          assert.deepEqual(
            accountIgnoresGuest.videos?.map((video) => video.professionalId),
            professionals,
          );
          const community = await flow({
            action: "start",
            stateId: randomUUID(),
            context: { surface: "community", communitySlug },
          });
          assert.deepEqual(
            community.videos?.map((video) => video.professionalId),
            [professionals[0]],
          );
          assert.equal(
            (await request("/preferences/hidden-themes", { communityId: theme.id, hidden: false }))
              .status,
            200,
          );
          const restored = await flow({ action: "resume", stateId: selectedStateId });
          assert.deepEqual(restored.videos, selected.videos);
          await db.community.update({ where: { id: theme.id }, data: { active: false } });
          const stale = await flow({ action: "start", stateId: randomUUID() });
          assert.deepEqual(
            stale.videos?.map((video) => video.professionalId),
            [professionals[0]],
          );
        } finally {
          await db.community_post.updateMany({
            where: { community_id: theme.id },
            data: { community_id: original.id },
          });
          await db.video_asset.updateMany({
            where: { owner_id: professionals[1], context_id: theme.slug },
            data: { context_id: communitySlug },
          });
          await db.user_background.deleteMany({
            where: {
              user_id: users[0],
              type: { in: [CONTENT_PREFERENCE_TYPE, HIDDEN_THEME_TYPE] },
            },
          });
          await db.community.delete({ where: { id: theme.id } });
        }
      },
    );
    await t.test(
      "hidden preferences require real authentication and reject injected owners",
      async () => {
        assert.equal(
          (await request("/preferences/hidden-professionals", undefined, null)).status,
          401,
        );
        for (const extra of [
          { userId: users[1] },
          { score: 100 },
          { hidden: "true" },
          { professionalId: "" },
        ])
          assert.equal(
            (
              await request("/preferences/hidden-professionals", {
                professionalId: professionals[0],
                hidden: true,
                ...extra,
              })
            ).status,
            400,
          );
        assert.equal(
          (
            await request("/preferences/hidden-professionals", {
              professionalId: "missing",
              hidden: true,
            })
          ).status,
          409,
        );
        assert.equal(
          (
            await request("/preferences/hidden-professionals", {
              professionalId: users[1],
              hidden: true,
            })
          ).status,
          409,
        );
        assert.deepEqual(await read(), []);
      },
    );
    await t.test(
      "concurrent distinct and duplicate choices persist independently and privately",
      async () => {
        await Promise.all([
          change(professionals[0], true),
          change(professionals[1], true),
          change(professionals[0], true),
        ]);
        assert.deepEqual(await read(), [...professionals].sort());
        assert.deepEqual(await read(1), []);
        assert.equal(
          await db.user_background.count({
            where: { user_id: users[0], type: HIDDEN_PROFESSIONAL_TYPE },
          }),
          2,
        );
        await Promise.all(professionals.map((id) => change(id, false)));
        assert.deepEqual(await read(), []);
      },
    );
    await t.test(
      "a hidden professional is removed on resume without discarding others' interest",
      async () => {
        const stateId = randomUUID();
        const first = await flow({ action: "start", stateId });
        assert.equal(first.status, "ready");
        assert.equal(first.videos?.length, 2);
        const [hidden, retained] = first.videos!;
        await profiles.record(
          { userId: users[0], visitorKey: visitorId, measurementAllowed: true },
          { exposureId: retained.exposureId, eventId: randomUUID() },
        );
        await change(hidden.professionalId, true);
        const resumed = await flow({ action: "resume", stateId });
        assert.deepEqual(resumed.videos, [retained]);
        assert.equal(resumed.revision, 0);
        const advanced = await flow({ action: "advance", stateId, revision: 0 });
        assert.equal(advanced.status, "ready");
        assert.deepEqual(
          advanced.videos?.map((v) => v.professionalId),
          [retained.professionalId],
        );
        assert.notEqual(advanced.videos?.[0].exposureId, retained.exposureId);
        const fresh = await flow({
          action: "start",
          stateId: randomUUID(),
          context: { surface: "community", communitySlug },
        });
        assert.deepEqual(
          fresh.videos?.map((v) => v.professionalId),
          [retained.professionalId],
        );
        const other = await flow({ action: "start", stateId: randomUUID() }, 1);
        assert.deepEqual(
          other.videos?.map((v) => v.professionalId),
          professionals,
        );
        await change(hidden.professionalId, false);
      },
    );
    await t.test(
      "restoring is idempotent and restores eligibility without rewriting queue or themes",
      async () => {
        const before = await db.distribution_initial_position.findMany({
          where: { activation_id: activationId },
          orderBy: { position: "asc" },
        });
        const community = await db.community.findUniqueOrThrow({ where: { slug: communitySlug } });
        await saveThemePreferences(users[0], { action: "select", communityIds: [community.id] });
        await change(professionals[0], true);
        await change(professionals[0], false);
        await change(professionals[0], false);
        assert.deepEqual(await read(), []);
        assert.deepEqual(await readThemePreferences(users[0]), {
          action: "select",
          communityIds: [community.id],
        });
        const current = await flow({ action: "start", stateId: randomUUID() });
        // Restoring eligibility does not erase the other professional's prior interest.
        assert.deepEqual(
          current.videos?.map((v) => v.professionalId),
          [...professionals].reverse(),
        );
        assert.deepEqual(
          await db.distribution_initial_position.findMany({
            where: { activation_id: activationId },
            orderBy: { position: "asc" },
          }),
          before,
        );
        assert.equal(await db.contact_request.count({ where: { user_id: { in: users } } }), 0);
      },
    );
    await t.test(
      "explicit choices survive measurement revocation and have no 90-day expiry",
      async () => {
        await change(professionals[0], true);
        await db.user_background.updateMany({
          where: { user_id: users[0], type: HIDDEN_PROFESSIONAL_TYPE },
          data: { createdAt: new Date(0) },
        });
        await db.marketing_consent.update({
          where: { user_id: users[0] },
          data: { revoked_at: new Date() },
        });
        assert.deepEqual(await read(), [professionals[0]]);
        await change(professionals[0], false);
        await change(professionals[1], true);
        assert.equal(
          (await flow({ action: "start", stateId: randomUUID() })).status,
          "unavailable",
        );
        assert.deepEqual(await repository.list(users[0]), new Set([professionals[1]]));
        await change(professionals[1], false);
      },
    );
    await t.test("restoring unavailable professionals remains possible", async () => {
      await change(professionals[0], true);
      await db.user.update({ where: { id: professionals[0] }, data: { active: false } });
      try {
        await change(professionals[0], false);
        assert.deepEqual(await read(), []);
        assert.equal(
          await repository.set(users[0], { professionalId: professionals[0], hidden: true }),
          false,
        );
      } finally {
        await db.user.update({ where: { id: professionals[0] }, data: { active: true } });
      }
    });
  } finally {
    flags.forEach((flag, index) => {
      if (previousFlags[index] === undefined) delete process.env[flag];
      else process.env[flag] = previousFlags[index];
    });
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.distribution_feed_state.deleteMany({ where: { actor_user_id: { in: users } } });
    await db.distribution_video_exposure.deleteMany({ where: { actor_user_id: { in: users } } });
    await db.distribution_feed_state.deleteMany({
      where: { activation_id: activationId, visitor_key: `v:${visitorId}` },
    });
    await db.distribution_video_exposure.deleteMany({
      where: { activation_id: activationId, visitor_key: `v:${visitorId}` },
    });
    await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
    await db.user.deleteMany({ where: { id: { in: users } } });
  }
}
