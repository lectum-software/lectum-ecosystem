import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import express from "express";
import { monitoringPeriods } from "./validator/monitoring";

type TestPeriod = {
  clicks: {
    canonical: {
      total_clicks: number | null;
      unique_session_professional_day: number | null;
      excluded: number;
    };
    legacy_contacts: { total_clicks: number };
    legacy_analytics: { total_clicks: number };
  };
  public_posts_created: number;
  public_text_posts_created: number;
};
type TestItem = {
  profile: { profile_complete: boolean };
  social_sharing: {
    state: string;
    authorized: boolean | null;
    instagram_username: string | null;
    confirmed_at: string | null;
  };
  psychologist_code: string;
  public_name: string | null;
  subscription: {
    selection: string;
    renewal_at: string | null;
    cancellation_recorded: boolean;
    cancellation_scheduled_at: string | null;
  };
  periods: { current: TestPeriod; previous: TestPeriod };
  publications: { currently_public_videos: number; last_video_published_at: string | null };
  last_observed_activity: { at: string | null };
  coverage: { conversion: number | null };
};
type TestBody = {
  schema_version: string;
  data: {
    item: TestItem;
    items: TestItem[];
    periods: ReturnType<typeof monitoringPeriods>;
    page: { next_cursor: string | null };
  };
};
test("monitoring HTTP reads real isolated facts, protects private data and refreshes between pages", {
  skip: process.env.MUSE_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55472");
  assert.equal(url.pathname, "/lectum_muse_test");
  const { default: db } = await import("@/modules/muse-capture/database");
  const { default: router } = await import("./index");
  const suffix = randomUUID();
  const id = `000-muse-${suffix}-a`;
  const second = `000-muse-${suffix}-b`;
  const patient = `000-muse-${suffix}-patient`;
  const token = "monitoring-http-test-only-not-a-real-token";
  const key = `test-${suffix}`;
  const contentToken = "content-http-test-only-not-a-real-token";
  const envBefore = { ...process.env };
  Object.assign(process.env, {
    MUSE_READ_ENABLED: "true",
    MUSE_MONITORING_KEY_ID: key,
    MUSE_MONITORING_TOKEN_HASH: createHash("sha256").update(token).digest("hex"),
    MUSE_CONTENT_KEY_ID: key,
    MUSE_CONTENT_TOKEN_HASH: createHash("sha256").update(contentToken).digest("hex"),
  });
  const app = express();
  app.use(router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const root = `http://127.0.0.1:${address.port}`;
  const request = async (path: string, credential = token) => {
    const response = await fetch(root + path, {
      headers: { Authorization: `Bearer ${credential}` },
    });
    return { response, body: (await response.json()) as TestBody };
  };
  const periods = monitoringPeriods(new Date().toISOString(), 7);
  const start = new Date(`${periods.current.from}T03:00:00Z`);
  const plan = `muse-plan-${suffix}`;
  const community = `muse-community-${suffix}`;
  try {
    for (const [uid, published] of [
      [id, true],
      [second, false],
    ] as const)
      await db.user.create({
        data: {
          id: uid,
          name: published ? "Nome profissional público" : "PRIVATE_UNPUBLISHED_NAME",
          email: `${uid}@example.invalid`,
          role: "psicologo",
          psychologist_profile: {
            create: {
              published,
              crp: "06/12345",
              cpf: "PRIVATE_DOCUMENT",
              gender: "PRIVATE_GENDER",
              whatsapp: "PRIVATE_PHONE",
              bio: "PRIVATE_BIO",
              birthdate: new Date("1980-01-01"),
              professional_address_street: "PRIVATE_ADDRESS",
            },
          },
        },
      });
    await db.user.create({
      data: { id: patient, name: "PRIVATE_PATIENT", email: `${patient}@example.invalid` },
    });
    await db.subscription_plan.create({
      data: { id: plan, slug: plan, name: "Plano de teste", interval: "month", price_cents: 12345 },
    });
    const profile = await db.psychologist_profile.findUniqueOrThrow({ where: { user_id: id } });
    await db.professional_subscription.create({
      data: {
        psychologist_id: profile.id,
        plan_id: plan,
        status: "cancelada",
        source: "stripe",
        current_period_end: new Date(Date.now() + 86400000 * 10),
        contracted_amount_cents: 99999,
      },
    });
    await db.community.create({
      data: {
        id: community,
        name: "Tema público",
        slug: community,
        description: "PRIVATE_DESCRIPTION",
      },
    });
    await db.community_post.create({
      data: {
        author_id: id,
        community_id: community,
        title: "PRIVATE_POST_TITLE",
        content: "PRIVATE_POST_TEXT",
        createdAt: start,
      },
    });
    const asset = `muse-asset-${suffix}`;
    await db.video_asset.create({
      data: {
        id: asset,
        owner_id: id,
        provider_uid: suffix.replaceAll("-", ""),
        purpose: "profile_presentation",
        context_id: profile.id,
        status: "ready",
        mime_type: "video/mp4",
        size_bytes: 100n,
        upload_expires_at: new Date(),
        createdAt: start,
        ready_at: start,
      },
    });
    await db.psychologist_profile.update({
      where: { id: profile.id },
      data: { video_url: `/api/private/video-assets/${asset}/playback` },
    });
    await db.visitor_session.create({
      data: {
        visitor_id: `PRIVATE_VISITOR-${suffix}`,
        session_id: "PRIVATE_SESSION",
        user_id: id,
        last_seen_at: start,
      },
    });
    await db.user_token.create({ data: { user_id: second, token: "PRIVATE_LOGIN_TOKEN" } });
    for (const [i, traffic] of ["unclassified", "unclassified", "internal"].entries()) {
      const contact = await db.contact_request.create({
        data: { psychologist_id: id, user_id: patient, createdAt: start },
      });
      await db.ai_contact_snapshot.create({
        data: {
          contact_id: contact.id,
          event_key: `${suffix}-${i}`,
          professional_id: id,
          session_key: "PRIVATE_SESSION_HASH",
          visitor_key: "PRIVATE_VISITOR_HASH",
          attribution: {},
          click_ids: {},
          traffic,
          consent_coverage: "fixture",
          received_at: start,
        },
      });
    }
    await db.contact_request.createMany({
      data: [
        { psychologist_id: id, createdAt: new Date(start.getTime() - 1) },
        { psychologist_id: id, createdAt: start },
        { psychologist_id: id, user_id: id, createdAt: start },
      ],
    });
    await db.important_action_event.create({
      data: {
        visitor_id: "PRIVATE_VISITOR",
        session_id: "PRIVATE_SESSION",
        action_type: "whatsapp_click",
        target_type: "psychologist",
        target_id: id,
        user_id: patient,
        occurred_at: start,
      },
    });
    const detail = await request(`/psychologists/${id}/summary?period_days=7`);
    assert.equal(detail.response.status, 200, JSON.stringify(detail.body));
    assert.equal(detail.body.schema_version, "1.0");
    const item = detail.body.data.item;
    assert.equal(item.public_name, "Nome profissional público");
    assert.equal(item.subscription.selection, "current_entitlement");
    assert.equal(item.subscription.renewal_at, null);
    assert.equal(item.subscription.cancellation_recorded, true);
    assert.equal(item.subscription.cancellation_scheduled_at, null);
    assert.equal(item.periods.current.clicks.canonical.total_clicks, 2);
    assert.equal(item.periods.current.clicks.canonical.unique_session_professional_day, 1);
    assert.equal(item.periods.current.clicks.canonical.excluded, 1);
    assert.equal(item.periods.current.clicks.legacy_contacts.total_clicks, 1);
    assert.equal(item.periods.previous.clicks.legacy_contacts.total_clicks, 1);
    assert.equal(item.periods.current.clicks.legacy_analytics.total_clicks, 1);
    assert.equal(item.publications.currently_public_videos, 1);
    assert.equal(item.periods.current.public_posts_created, 1);
    assert.equal(item.periods.current.public_text_posts_created, 1);
    assert.equal(item.last_observed_activity.at, `${periods.current.from}T00:00:00-03:00`);
    assert.equal(item.publications.last_video_published_at, null);
    assert.equal(item.coverage.conversion, null);
    assert.equal(item.social_sharing.state, "not_answered");
    assert.equal(item.social_sharing.authorized, null);
    await db.psychologist_profile.update({
      where: { user_id: id },
      data: {
        social_sharing_authorized: true,
        instagram_collaboration_requested: true,
        instagram_username: "psi.exemplo",
        social_sharing_confirmed_at: new Date("2026-12-28T15:00:00Z"),
      },
    });
    const authorized = await request(`/psychologists/${id}/summary`);
    assert.equal(authorized.body.data.item.social_sharing.state, "authorized");
    assert.equal(authorized.body.data.item.social_sharing.instagram_username, "psi.exemplo");
    assert.equal(
      authorized.body.data.item.social_sharing.confirmed_at,
      "2026-12-28T12:00:00-03:00",
    );
    await db.psychologist_profile.update({
      where: { user_id: id },
      data: {
        social_sharing_authorized: false,
        instagram_collaboration_requested: false,
        instagram_username: null,
        social_sharing_confirmed_at: new Date(),
      },
    });
    const refusal = await request(`/psychologists/${id}/summary`);
    assert.equal(refusal.body.data.item.social_sharing.state, "refused");
    assert.equal(refusal.body.data.item.social_sharing.instagram_username, null);
    const text = JSON.stringify(detail.body);
    assert.equal(text.includes("PRIVATE_"), false);
    assert.equal(text.includes(patient), false);
    for (const forbidden of [
      "cpf",
      "gender",
      "birthdate",
      "whatsapp",
      "email",
      "contracted_amount_cents",
      "price_cents",
    ])
      assert.equal(text.includes(`"${forbidden}":`), false);
    const hidden = await request(`/psychologists/${second}/summary`);
    assert.equal(hidden.body.data.item.public_name, null);
    assert.equal(hidden.body.data.item.last_observed_activity.at, null);
    assert.equal((await request(`/psychologists/${patient}/summary`)).response.status, 404);
    assert.equal((await request("/psychologists/monitoring", contentToken)).response.status, 403);
    assert.equal((await request("/content/videos")).response.status, 403);
    assert.equal(
      (await request("/psychologists/monitoring?updated_since=2026-12-01T00:00:00Z")).response
        .status,
      400,
    );
    const partial = await request(
      "/psychologists/monitoring?include_today=true&incomplete_profile=true&without_public_video=true&limit=1",
    );
    assert.equal(partial.response.status, 200);
    assert.equal(partial.body.data.periods.complete_civil_days, false);
    assert.equal(partial.body.data.periods.includes_current_partial_day, true);
    for (const item of partial.body.data.items) assert.equal(item.profile.profile_complete, false);
    const first = await request("/psychologists/monitoring?period_days=7&limit=1");
    assert.equal(first.response.status, 200);
    assert.equal(first.body.data.items[0].psychologist_code, id);
    assert.equal(first.body.data.items[0].social_sharing.state, "refused");
    const cursor = first.body.data.page.next_cursor;
    assert.ok(cursor);
    assert.equal(
      (await request(`/psychologists/monitoring?period_days=30&limit=1&cursor=${cursor}`)).response
        .status,
      400,
    );
    await db.user.update({ where: { id: second }, data: { active: false } });
    const next = await request(`/psychologists/monitoring?period_days=7&limit=1&cursor=${cursor}`);
    assert.equal(next.response.status, 200);
    assert.deepEqual(next.body.data.items[0], {
      psychologist_code: second,
      unavailable: true,
      reason: "account_unavailable",
    });
    assert.deepEqual(next.body.data.periods, first.body.data.periods);
    const audit = await db.$queryRaw<
      Array<{ n: bigint }>
    >`SELECT count(*) AS n FROM ai_read_access WHERE credential_id=${`monitoring:${key}`} AND status=200 AND row_count=1`;
    assert.ok(audit[0].n > 0n);
    process.env.MUSE_MONITORING_TOKEN_HASH = undefined;
    assert.equal((await request(`/psychologists/${id}/summary`)).response.status, 401);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.ai_content_catalog.deleteMany({ where: { asset_id: `muse-asset-${suffix}` } });
    await db.important_action_event.deleteMany({ where: { target_id: id } });
    await db.user.deleteMany({ where: { id: { in: [id, second, patient] } } });
    await db.community.deleteMany({ where: { id: community } });
    await db.subscription_plan.deleteMany({ where: { id: plan } });
    await db.ai_content_catalog.deleteMany({ where: { asset_id: `muse-asset-${suffix}` } });
    await db.$executeRaw`DELETE FROM ai_read_access WHERE credential_id IN(${`monitoring:${key}`},${`content:${key}`})`;
    await db.$executeRaw`DELETE FROM ai_read_cursors WHERE credential_id LIKE ${`monitoring:${key}:%`}`;
    for (const name of Object.keys(process.env)) if (!(name in envBefore)) delete process.env[name];
    Object.assign(process.env, envBefore);
    await db.$disconnect();
  }
});
