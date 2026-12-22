import assert from "node:assert/strict";
import test from "node:test";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { exposureHeartbeatSchema } from "./exposure-tracking-service";
import { exposureVideoKey, exposureVideoLocator } from "./exposure-video-identity";
import type { FeedVideoCandidate } from "./feed-candidates-repository";

const candidate: FeedVideoCandidate = {
  professionalId: "professional",
  postId: "post",
  replyId: null,
  mediaId: null,
  communitySlug: "theme",
  kind: "original",
  mediaUrl: videoAssetPlaybackReference("asset_12345"),
};

test("media identity survives origin changes but not replacement", () => {
  const key = exposureVideoKey(candidate);
  assert.equal(
    key,
    exposureVideoKey({ ...candidate, mediaUrl: `https://lectum.invalid${candidate.mediaUrl}` }),
  );
  assert.notEqual(
    key,
    exposureVideoKey({ ...candidate, mediaUrl: videoAssetPlaybackReference("asset_54321") }),
  );
  assert.equal(key.includes("playback"), false);
  assert.equal(key.includes("https"), false);
  assert.deepEqual(exposureVideoLocator(key, "professional"), {
    professionalId: "professional",
    postId: "post",
    replyId: null,
    mediaId: null,
    kind: "original",
  });
});

test("identity rejects malformed persisted keys and foreign media", () => {
  for (const key of ["", "null", "[]", "{}", "x".repeat(1025)])
    assert.equal(exposureVideoLocator(key, "professional"), null);
  assert.throws(() =>
    exposureVideoKey({ ...candidate, mediaUrl: "https://example.invalid/v.mp4" }),
  );
});

test("heartbeat admits strict measurement fields only and never coerces input", () => {
  const interval = {
    startMs: 0,
    endMs: 5000,
    visibleFraction: 0.8,
    playing: true,
    buffering: false,
    documentVisible: true,
  };
  const body = { exposureId: "issued", intervals: [interval] };
  assert.equal(exposureHeartbeatSchema.safeParse(body).success, true);
  for (const bad of [
    { ...body, professionalId: "injected" },
    { ...body, intervals: [{ ...interval, playing: "true" }] },
    { ...body, intervals: [{ ...interval, visibleFraction: 1.1 }] },
    { ...body, intervals: [{ ...interval, startMs: 5000 }] },
    { ...body, intervals: [{ ...interval, endMs: "5000" }] },
    { ...body, intervals: Array(1001).fill(interval) },
  ])
    assert.equal(exposureHeartbeatSchema.safeParse(bad).success, false);
});

test("presentation identity is separate from post identity and rejects malformed locators", () => {
  const intro = {
    kind: "presentation" as const,
    professionalId: "professional",
    profileId: "profile",
    mediaUrl: candidate.mediaUrl,
  };
  const key = exposureVideoKey(intro);
  assert.notEqual(key, exposureVideoKey(candidate));
  assert.equal(
    key,
    exposureVideoKey({ ...intro, mediaUrl: `https://lectum.invalid${intro.mediaUrl}` }),
  );
  assert.equal(key.includes("playback"), false);
  const fingerprint = JSON.parse(key)[3];
  for (const value of [
    ["v2", "presentation", "", fingerprint],
    ["v2", "presentation", "profile", "invalid"],
    ["v2", "presentation", "profile", fingerprint, "post"],
    ["v1", "presentation", "profile", null, null, fingerprint],
    ["v2", "original", "profile", fingerprint],
  ])
    assert.equal(exposureVideoLocator(JSON.stringify(value), "professional"), null);
  assert.throws(() =>
    exposureVideoKey({ ...intro, mediaUrl: "https://foreign.invalid/video.mp4" }),
  );
});
