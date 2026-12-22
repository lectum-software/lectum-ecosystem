import "../../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const { requestPostVideoDelivery } = await import("./video-delivery-client.ts");
const identity = { scope: "guest:consent", visitor_id: randomUUID(), session_id: randomUUID() };
const command = {
  professionalId: "professional",
  postId: "post",
  replyId: null,
  mediaId: "media",
  mediaUrl: "/video/current",
};
const ready = (selection = command) => ({
  status: "ready",
  exposureId: randomUUID(),
  ...selection,
});
const options = (data = ready()) => ({
  identity: () => identity,
  normalizeMedia: (value) => (value ? new URL(value, "https://media.example.invalid").href : null),
  send: async () => ({ status: 200, data }),
});
const signal = () => new AbortController().signal;

test("post and reply deliveries send only resource selection and bind the matching receipt", async () => {
  for (const selection of [command, { ...command, replyId: "reply", mediaId: null }]) {
    const data = ready(selection);
    let sent;
    const result = await requestPostVideoDelivery(selection, signal(), {
      ...options(data),
      send: async (body, _signal, assertCurrent) => {
        assertCurrent();
        sent = body;
        return { status: 200, data };
      },
    });
    assert.equal(result.exposureId, data.exposureId);
    assert.equal(
      result.owner,
      JSON.stringify([identity.scope, identity.visitor_id, identity.session_id]),
    );
    assert.deepEqual(sent, {
      postId: selection.postId,
      replyId: selection.replyId,
      mediaId: selection.mediaId,
      visitor_id: identity.visitor_id,
      session_id: identity.session_id,
      measurement_allowed: true,
    });
  }
});

test("absent permission and cancellation never send a delivery request", async () => {
  let calls = 0;
  const send = async () => {
    calls++;
    throw new Error("unexpected request");
  };
  assert.equal(
    await requestPostVideoDelivery(command, signal(), {
      ...options(),
      identity: () => null,
      send,
    }),
    null,
  );
  assert.equal(
    await requestPostVideoDelivery(command, AbortSignal.abort(), {
      ...options(),
      send,
    }),
    null,
  );
  assert.equal(calls, 0);
});

test("wrong post, reply, media id, media URL or professional cannot bind", async () => {
  for (const selection of [command, { ...command, replyId: "reply", mediaId: null }]) {
    for (const mismatch of [
      { postId: "other-post" },
      { replyId: selection.replyId ? null : "other-reply" },
      { mediaId: selection.mediaId ? null : "other-media" },
      { professionalId: "other-professional" },
      { mediaUrl: "/video/replaced" },
    ]) {
      assert.equal(
        await requestPostVideoDelivery(
          selection,
          signal(),
          options({
            ...ready(selection),
            ...mismatch,
          }),
        ),
        null,
        JSON.stringify(mismatch),
      );
    }
  }
});

test("matching normalized media is accepted, but unknown media and malformed receipts are rejected", async () => {
  const data = { ...ready(), mediaUrl: "https://media.example.invalid/video/current" };
  assert.equal(
    (await requestPostVideoDelivery(command, signal(), options(data))).exposureId,
    data.exposureId,
  );
  assert.equal(
    await requestPostVideoDelivery(command, signal(), {
      ...options(),
      normalizeMedia: () => null,
    }),
    null,
  );
  for (const data of [
    null,
    { status: "unavailable" },
    { ...ready(), exposureId: "not-issued" },
    { ...ready(), unexpected: true },
    { ...ready(), replyId: undefined },
  ])
    assert.equal(await requestPostVideoDelivery(command, signal(), options(data)), null);
  for (const status of [204, 400, 403, 503])
    assert.equal(
      await requestPostVideoDelivery(command, signal(), {
        ...options(),
        send: async () => ({ status, data: ready() }),
      }),
      null,
    );
});

test("late receipts cannot cross consent, account, visitor, session or cancellation boundaries", async () => {
  for (const next of [
    null,
    { ...identity, scope: "account:new" },
    { ...identity, scope: "guest:new-consent" },
    { ...identity, visitor_id: randomUUID() },
    { ...identity, session_id: randomUUID() },
  ]) {
    let current = identity;
    assert.equal(
      await requestPostVideoDelivery(command, signal(), {
        ...options(),
        identity: () => current,
        send: async () => {
          current = next;
          return { status: 200, data: ready() };
        },
      }),
      null,
    );
  }
  const controller = new AbortController();
  assert.equal(
    await requestPostVideoDelivery(command, controller.signal, {
      ...options(),
      send: async () => {
        controller.abort();
        return { status: 200, data: ready() };
      },
    }),
    null,
  );
});

test("transport can revalidate before dispatch; failures degrade without a receipt", async () => {
  let current = identity;
  let dispatched = false;
  assert.equal(
    await requestPostVideoDelivery(command, signal(), {
      ...options(),
      identity: () => current,
      send: async (_body, _signal, assertCurrent) => {
        current = null;
        assertCurrent();
        dispatched = true;
        return { status: 200, data: ready() };
      },
    }),
    null,
  );
  assert.equal(dispatched, false);
  assert.equal(
    await requestPostVideoDelivery(command, signal(), {
      ...options(),
      send: async () => {
        throw new Error("offline");
      },
    }),
    null,
  );
});
