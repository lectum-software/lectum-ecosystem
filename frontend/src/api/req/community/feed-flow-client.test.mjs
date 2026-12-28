import "../../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const { createFeedFlowClient } = await import("./feed-flow-client.ts");
const { feedFlowResponseSchema } = await import("./feed-flow-contract.ts");
const { feedContentRows } = await import("../../../components/community/feed-content-rows.ts");
const { feedDeliveryEntries } = await import(
  "../../../components/community/content-video-feed-selection.ts"
);

const stateId = randomUUID();
const presentation = () => ({
  kind: "presentation",
  exposureId: randomUUID(),
  professionalId: "professional",
  postId: null,
  replyId: null,
  mediaId: null,
  batchNumber: 3,
  presentation: {
    profileId: "profile",
    mediaUrl: "/video/intro",
    bio: "Public bio",
    author: {
      id: "professional",
      name: "Professional",
      avatar: null,
      role: "psicologo",
      type_label: "Psicólogo",
      crp: null,
      verified: true,
      featured_badge: null,
      whatsapp_name: null,
      whatsapp_url: null,
    },
  },
});

test("presentation contract is independent from posts and works in community context", async () => {
  const delivery = presentation();
  const data = { status: "ready", stateId, revision: 0, videos: [delivery] };
  assert.equal(feedFlowResponseSchema.safeParse(data).success, true);
  for (const alter of [
    (v) => {
      v.professionalId = "other";
    },
    (v) => {
      v.postId = "invented";
    },
    (v) => {
      v.presentation.author.verified = false;
    },
    (v) => {
      v.presentation.author.role = "paciente";
    },
  ]) {
    const invalid = structuredClone(data);
    alter(invalid.videos[0]);
    assert.equal(feedFlowResponseSchema.safeParse(invalid).success, false);
  }
  const client = createFeedFlowClient({
    identity: () => identity,
    send: async () => ({ status: 200, data }),
  });
  const result = await client.request({
    ...command(),
    context: { surface: "community", communitySlug: "anxiety" },
  });
  assert.equal(result.status, "ready");
  assert.equal(result.videos[0].kind, "presentation");
  assert.equal("post" in result.videos[0], false);
  const rows = feedContentRows([], result.videos);
  assert.equal(rows[0].key, delivery.exposureId);
  assert.equal(rows[0].post, null);
  assert.deepEqual(rows[0].presentation, result.videos[0]);
  const entries = feedDeliveryEntries(result.videos);
  assert.equal(entries[0].postId, null);
  assert.equal(entries[0].mediaUrl, delivery.presentation.mediaUrl);
  assert.equal(entries[0].distributionExposureId, delivery.exposureId);
});
const identity = {
  scope: "user:one:allowed",
  visitor_id: "visitor-111",
  session_id: "session-111",
};
const command = (action = "start") => ({
  action,
  stateId,
  context: { surface: "home" },
  ...(action === "advance" ? { revision: 0 } : {}),
});

test("previous state is an opaque optional start field, never client-authored progress", async () => {
  const previousStateId = randomUUID();
  let calls = 0;
  const client = createFeedFlowClient({
    identity: () => identity,
    send: async (body) => {
      calls++;
      assert.equal(body.previousStateId, previousStateId);
      return { status: 200, data: { status: "pending" } };
    },
  });
  assert.deepEqual(await client.request({ ...command(), previousStateId }), { status: "pending" });
  for (const body of [
    { ...command("resume"), previousStateId },
    { ...command("advance"), previousStateId },
    { ...command(), previousStateId: "not-an-id" },
    { ...command(), previousStateId, interestedBatches: 5 },
  ]) {
    assert.deepEqual(await client.request(body), { status: "unavailable" });
  }
  assert.equal(calls, 1);
});

test("all flow actions synchronize observations before selecting and re-read preferences", async () => {
  for (const action of ["start", "resume", "advance"]) {
    const order = [];
    let themes = ["before"];
    const client = createFeedFlowClient({
      identity: () => identity,
      themeCommunityIds: () => themes,
      beforeRequest: async () => {
        order.push("measurements");
        themes = ["after"];
      },
      send: async (body) => {
        order.push("selection");
        assert.deepEqual(body.themeCommunityIds, ["after"]);
        return { status: 200, data: { status: "pending" } };
      },
    });
    await client.request(command(action));
    assert.deepEqual(order, ["measurements", "selection"]);
  }
});

test("changed ownership, revoked consent and abort during synchronization never send", async () => {
  for (const mode of ["owner", "consent", "abort"]) {
    let current = identity;
    let calls = 0;
    const controller = new AbortController();
    const client = createFeedFlowClient({
      identity: () => current,
      beforeRequest: async () => {
        if (mode === "owner") current = { ...identity, visitor_id: "other-visitor" };
        if (mode === "consent") current = null;
        if (mode === "abort") controller.abort();
      },
      send: async () => {
        calls++;
        return { status: 204, data: null };
      },
    });
    assert.deepEqual(await client.request(command(), controller.signal), { status: "unavailable" });
    assert.equal(calls, 0);
  }
});

test("measurement failure preserves selection and lack of consent never synchronizes", async () => {
  let current = identity;
  let waits = 0;
  let calls = 0;
  const client = createFeedFlowClient({
    identity: () => current,
    beforeRequest: async () => {
      waits++;
      throw new Error("measurement unavailable");
    },
    send: async () => {
      calls++;
      return { status: 200, data: { status: "pending" } };
    },
  });
  assert.deepEqual(await client.request(command()), { status: "pending" });
  assert.equal(calls, 1);
  current = null;
  assert.deepEqual(await client.request(command()), { status: "unavailable" });
  assert.equal(waits, 1);
});

test("explicit themes are sent only to home and re-read without persisting them in feed state", async () => {
  const sent = [];
  let themes = ["one", "one", "two"];
  const client = createFeedFlowClient({
    identity: () => identity,
    themeCommunityIds: () => themes,
    send: async (body) => {
      sent.push(body);
      return { status: 200, data: { status: "pending" } };
    },
  });
  await client.request(command());
  assert.deepEqual(sent[0].themeCommunityIds, ["one", "two"]);
  themes = ["three"];
  await client.request(command("resume"));
  assert.deepEqual(sent[1].themeCommunityIds, ["three"]);
  await client.request({ ...command(), context: { surface: "community", communitySlug: "other" } });
  assert.equal("themeCommunityIds" in sent[2], false);
  themes = Array(501).fill("one");
  assert.deepEqual(await client.request(command()), { status: "unavailable" });
  assert.equal(sent.length, 3);
});

test("theme choices never grant measurement permission", async () => {
  let reads = 0;
  const client = createFeedFlowClient({
    identity: () => null,
    themeCommunityIds: () => {
      reads += 1;
      return ["one"];
    },
    send: async () => {
      throw new Error("must not send");
    },
  });
  assert.deepEqual(await client.request(command()), { status: "unavailable" });
  assert.equal(reads, 0);
});

test("guest exclusions are bounded, refreshed and scoped to the surface", async () => {
  const sent = [];
  let hidden = { hiddenCommunityIds: ["one", "one"], hiddenProfessionalIds: ["pro"] };
  const client = createFeedFlowClient({
    identity: () => identity,
    exclusions: () => hidden,
    send: async (body) => {
      sent.push(body);
      return { status: 200, data: { status: "pending" } };
    },
  });
  await client.request(command());
  assert.deepEqual(sent[0].hiddenCommunityIds, ["one"]);
  assert.deepEqual(sent[0].hiddenProfessionalIds, ["pro"]);
  await client.request({ ...command(), context: { surface: "community", communitySlug: "one" } });
  assert.equal("hiddenCommunityIds" in sent[1], false);
  assert.deepEqual(sent[1].hiddenProfessionalIds, ["pro"]);
  hidden = { hiddenCommunityIds: [], hiddenProfessionalIds: [] };
  await client.request(command("resume"));
  assert.equal("hiddenProfessionalIds" in sent[2], false);
  hidden.hiddenProfessionalIds = Array(501).fill("pro");
  assert.deepEqual(await client.request(command()), { status: "unavailable" });
  assert.equal(sent.length, 3);
});
const author = {
  id: "professional-1",
  name: "Public name",
  avatar: null,
  role: "psicologo",
  type_label: "Psicologo",
  crp: null,
  verified: true,
  featured_badge: null,
  whatsapp_name: null,
  whatsapp_url: null,
};
test("batch numbers are additive, validated and never inferred from revisions", () => {
  const legacy = delivery();
  legacy.revision = 99;
  assert.equal(feedFlowResponseSchema.parse(legacy).videos[0].batchNumber, undefined);
  const current = delivery();
  current.videos[0].batchNumber = 3;
  assert.equal(feedFlowResponseSchema.parse(current).videos[0].batchNumber, 3);
  for (const invalid of [0, -1, 1.5, "3", 2_147_483_648]) {
    current.videos[0].batchNumber = invalid;
    assert.equal(feedFlowResponseSchema.safeParse(current).success, false);
  }
});
function delivery() {
  const exposureId = randomUUID();
  return {
    status: "ready",
    stateId,
    revision: 0,
    videos: [
      {
        exposureId,
        professionalId: author.id,
        postId: "post-1",
        replyId: null,
        mediaId: "media-1",
        kind: "original",
        post: {
          id: "post-1",
          title: "Title",
          content: "Text",
          anonymous: false,
          status: "publicado",
          upvotes_count: 0,
          downvotes_count: 0,
          replies_count: 0,
          saves_count: 0,
          created_at: "2026-12-20T00:00:00Z",
          edited_at: null,
          tags: [],
          featured_badge: null,
          media_url: "https://example.org/video.mp4",
          media_type: "video",
          thumbnail_url: null,
          media_items: [
            {
              id: "media-1",
              media_url: "https://example.org/video.mp4",
              media_type: "video",
              thumbnail_url: null,
              position: 0,
            },
          ],
          current_user_vote: null,
          saved: false,
          muted_by_current_user: false,
          has_psychologist_reply: false,
          community: {
            id: "community-1",
            name: "Community",
            slug: "community",
            description: null,
            category: null,
            members_count: 0,
            avatar_url: null,
            visual_primary_color: null,
            visual_primary_dark_color: null,
            visual_soft_color: null,
            visual_text_color: null,
            visual_gradient_color: null,
            created_at: "2026-12-20T00:00:00Z",
          },
          author: { ...author },
          highlighted_professional_reply: null,
          distribution_exposure_id: exposureId,
        },
      },
    ],
  };
}
function setup(send, timeoutMs = 1000) {
  let current = { ...identity };
  const calls = [];
  const client = createFeedFlowClient({
    identity: () => current,
    timeoutMs,
    send: async (...args) => {
      calls.push(args[0]);
      return send(...args);
    },
  });
  return {
    client,
    calls,
    change: (value) => {
      current = value;
    },
  };
}
test("valid public delivery preserves selected video and strips unknown/private fields", () => {
  const data = delivery();
  data.candidate = { private: true };
  data.videos[0].post.author.email = "not-public";
  const result = feedFlowResponseSchema.parse(data);
  assert.equal(result.videos[0].exposureId, data.videos[0].exposureId);
  assert.equal(result.videos[0].post.author.email, undefined);
  assert.equal(result.candidate, undefined);
});
test("valid nested response is kept instead of the original post video", () => {
  const data = delivery();
  const item = data.videos[0];
  item.kind = "response";
  item.replyId = "nested-reply";
  item.mediaId = null;
  item.post.author = { ...author, id: "patient", role: "paciente" };
  item.post.media_items = [];
  item.post.media_url = null;
  item.post.media_type = null;
  delete item.post.distribution_exposure_id;
  item.post.highlighted_professional_reply = {
    id: item.replyId,
    author: { ...author },
    distribution_exposure_id: item.exposureId,
    title: null,
    content: "Reply",
    media_url: "https://example.org/reply.mp4",
    media_type: "video",
    thumbnail_url: null,
    upvotes_count: 0,
    created_at: "2026-12-20",
    edited_at: null,
    parent_reply_id: "parent",
    parent_content: "Parent",
    saved: false,
  };
  assert.deepEqual(feedFlowResponseSchema.parse(data), data);
  item.post.highlighted_professional_reply.author.id = "other";
  assert.equal(feedFlowResponseSchema.safeParse(data).success, false);
});
test("malformed or contradictory delivery cannot enter client state", () => {
  const mutations = [
    (data) => {
      data.videos[0].postId = "other";
    },
    (data) => {
      data.videos[0].professionalId = "other";
    },
    (data) => {
      data.videos[0].post.distribution_exposure_id = randomUUID();
    },
    (data) => {
      data.videos[0].post.media_items[0].media_url = "different";
    },
    (data) => {
      data.videos.push(structuredClone(data.videos[0]));
    },
    (data) => {
      data.status = "exhausted";
    },
    (data) => {
      data.videos = [];
    },
    (data) => {
      data.revision = -1;
    },
    (data) => {
      data.videos[0].post.media_items = null;
    },
  ];
  for (const mutate of mutations) {
    const data = delivery();
    mutate(data);
    assert.equal(feedFlowResponseSchema.safeParse(data).success, false);
  }
});
test("only approved request fields and captured identity are sent", async () => {
  const data = delivery();
  const { client, calls } = setup(async () => ({ status: 200, data }));
  assert.deepEqual(await client.request(command()), data);
  assert.deepEqual(calls, [
    {
      ...command(),
      visitor_id: identity.visitor_id,
      session_id: identity.session_id,
      measurement_allowed: true,
    },
  ]);
  await client.request({ ...command(), professionalIds: ["injected"] });
  assert.equal(calls.length, 1);
});
test("no permission or canceled request means no network call", async () => {
  const { client, calls, change } = setup(async () => assert.fail());
  change(null);
  assert.deepEqual(await client.request(command()), { status: "unavailable" });
  change(identity);
  assert.deepEqual(await client.request(command(), AbortSignal.abort()), { status: "unavailable" });
  assert.equal(calls.length, 0);
});
test("account, visitor, session or permission change discards a delayed response", async () => {
  for (const next of [
    null,
    { ...identity, scope: "other" },
    { ...identity, visitor_id: "another" },
    { ...identity, session_id: "another" },
  ]) {
    const pending = Promise.withResolvers();
    const { client, change } = setup(() => pending.promise);
    const request = client.request(command());
    await new Promise(setImmediate);
    change(next);
    pending.resolve({ status: 200, data: delivery() });
    assert.deepEqual(await request, { status: "unavailable" });
  }
});
test("identity is checked again immediately before network dispatch", async () => {
  const { client, change, calls } = setup(async () => assert.fail());
  const request = client.request(command());
  change(null);
  assert.deepEqual(await request, { status: "unavailable" });
  assert.equal(calls.length, 0);
});
test("concurrent transitions do not issue a second POST", async () => {
  const pending = Promise.withResolvers();
  const { client, calls } = setup(() => pending.promise);
  const first = client.request(command());
  assert.deepEqual(await client.request(command("advance")), { status: "pending" });
  pending.resolve({ status: 200, data: delivery() });
  await first;
  assert.equal(calls.length, 1);
});
test("conflict and pending remain explicit without retry or accidental advance", async () => {
  for (const response of [
    { status: 409, data: { status: "conflict" } },
    { status: 200, data: { status: "pending" } },
  ]) {
    const { client, calls } = setup(async () => response);
    assert.deepEqual(await client.request(command("advance")), response.data);
    assert.equal(calls.length, 1);
  }
});
test("disabled delivery is explicit for flags-off and expired server state", async () => {
  for (const response of [
    { status: 204, data: null },
    { status: 200, data: { status: "disabled" } },
  ]) {
    const { client, calls } = setup(async () => response);
    assert.deepEqual(await client.request(command()), { status: "disabled" });
    assert.equal(calls.length, 1);
  }
});

test("old API, invalid response and network failures safely decline", async () => {
  for (const response of [
    { status: 404, data: null },
    { status: 503, data: null },
    { status: 409, data: delivery() },
    { status: 200, data: { success: true } },
  ]) {
    const { client, calls } = setup(async () => response);
    assert.deepEqual(await client.request(command()), { status: "unavailable" });
    assert.equal(calls.length, 1);
  }
  const { client } = setup(async () => {
    throw new Error("private provider error");
  });
  assert.deepEqual(await client.request(command()), { status: "unavailable" });
});
test("wrong state, community or advance revision are rejected", async () => {
  const data = delivery();
  const { client } = setup(async () => ({ status: 200, data }));
  data.stateId = randomUUID();
  assert.deepEqual(await client.request(command()), { status: "unavailable" });
  data.stateId = stateId;
  assert.deepEqual(
    await client.request({
      ...command(),
      context: { surface: "community", communitySlug: "other" },
    }),
    { status: "unavailable" },
  );
  assert.deepEqual(await client.request(command("advance")), { status: "unavailable" });
  data.revision = 1;
  assert.deepEqual(await client.request(command("advance")), data);
});
test("exhausted same-revision result is valid and does not synthesize replacements", async () => {
  const data = { status: "exhausted", stateId, revision: 0, videos: [] };
  const { client } = setup(async () => ({ status: 200, data }));
  assert.deepEqual(await client.request(command("advance")), data);
});
test("timeout and abort settle even if transport ignores cancellation", async () => {
  const { client, calls } = setup(() => new Promise(() => {}), 10);
  assert.deepEqual(await client.request(command()), { status: "unavailable" });
  const controller = new AbortController();
  const request = client.request(command(), controller.signal);
  controller.abort();
  assert.deepEqual(await request, { status: "unavailable" });
  assert.equal(calls.length, 1);
});
