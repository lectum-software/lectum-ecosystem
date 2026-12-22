import "../../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const { requestPresentationDelivery } = await import("./presentation-delivery-client.ts");

const command = {
  professionalId: "professional",
  surface: "directory",
  mediaUrl: "/video/current",
};
const identity = { scope: "guest:consent", visitor_id: randomUUID(), session_id: randomUUID() };
const ready = () => ({
  status: "ready",
  exposureId: randomUUID(),
  professionalId: command.professionalId,
  profileId: "profile",
  mediaUrl: command.mediaUrl,
});
const options = (data = ready()) => ({
  identity: () => identity,
  normalizeMedia: (value) => value,
  send: async () => ({ status: 200, data }),
});
const signal = () => new AbortController().signal;

test("presentation delivery sends only resource selection and binds the authoritative result", async () => {
  const data = ready();
  let sent;
  const result = await requestPresentationDelivery(command, signal(), {
    ...options(data),
    send: async (body, _signal, assertCurrent) => {
      assertCurrent();
      sent = body;
      return { status: 200, data };
    },
  });
  assert.equal(result.exposureId, data.exposureId);
  assert.deepEqual(sent, {
    professionalId: command.professionalId,
    surface: "directory",
    visitor_id: identity.visitor_id,
    session_id: identity.session_id,
    measurement_allowed: true,
  });
});

test("absent permission and cancelled requests never request an exposure", async () => {
  let calls = 0;
  const send = async () => {
    calls++;
    throw new Error("unexpected");
  };
  assert.equal(
    await requestPresentationDelivery(command, signal(), {
      ...options(),
      identity: () => null,
      send,
    }),
    null,
  );
  assert.equal(
    await requestPresentationDelivery(command, AbortSignal.abort(), {
      ...options(),
      send,
    }),
    null,
  );
  assert.equal(calls, 0);
});

test("unavailable, malformed, wrong professional or replaced media never bind to the player", async () => {
  for (const data of [
    null,
    { status: "unavailable" },
    { ...ready(), exposureId: "client-made" },
    { ...ready(), professionalId: "other" },
    { ...ready(), mediaUrl: "/video/replaced" },
    { ...ready(), unexpected: true },
  ])
    assert.equal(await requestPresentationDelivery(command, signal(), options(data)), null);
  assert.equal(
    await requestPresentationDelivery(command, signal(), {
      ...options(),
      send: async () => ({ status: 204, data: ready() }),
    }),
    null,
  );
});

test("late responses cannot cross consent, account, session or navigation boundaries", async () => {
  for (const next of [
    null,
    { ...identity, scope: "account:new" },
    { ...identity, visitor_id: randomUUID() },
    { ...identity, session_id: randomUUID() },
  ]) {
    let current = identity;
    assert.equal(
      await requestPresentationDelivery(command, signal(), {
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
    await requestPresentationDelivery(command, controller.signal, {
      ...options(),
      send: async () => {
        controller.abort();
        return { status: 200, data: ready() };
      },
    }),
    null,
  );
});

test("transport failure degrades to playback without measurement", async () => {
  assert.equal(
    await requestPresentationDelivery(command, signal(), {
      ...options(),
      send: async () => {
        throw new Error("offline");
      },
    }),
    null,
  );
});
