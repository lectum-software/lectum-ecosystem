import assert from "node:assert/strict";
import { test } from "node:test";
import type { VideoProfileEntry } from "./attribution-policy";
import { selectNextBatch } from "./batch-policy";
import { profileVisitInterest, type VideoObservation } from "./profile-interest-policy";

const observation: VideoObservation = {
  professionalId: "a",
  canonicalVisitorId: "visitor",
  videoId: "first",
  startedAt: 1_000,
  endedAt: 2_000,
};
const entry: VideoProfileEntry = {
  professionalId: "a",
  canonicalVisitorId: "visitor",
  videoId: "first",
  eventId: "entry",
  occurredAt: 1_500,
  measurementAllowed: true,
};

test("opening profile alone retains the professional with another eligible video", () => {
  const interested = profileVisitInterest(observation, [entry]);
  assert.equal(interested, true);
  const result = selectNextBatch({
    professionals: [
      {
        id: "a",
        eligible: true,
        initialPriority: false,
        videos: [
          { id: "second", postId: "other-post", kind: "response", available: true, relevant: true },
        ],
      },
    ],
    previous: [
      {
        professionalId: "a",
        interestedBatches: 0,
        weakBatches: 0,
        signal: interested ? "interested" : "not_interested",
      },
    ],
    seenVideoIds: new Set(["first"]),
    skippedVideoIds: new Set(),
    hiddenProfessionalIds: new Set(),
    contactedProfessionalIds: new Set(),
    recentPostIds: [],
  });
  assert.equal(result.members[0]?.videoId, "second");
  assert.equal(result.members[0]?.reason, "continuation");
});

test("an old profile visit cannot renew interest on subsequent batches", () => {
  assert.equal(
    profileVisitInterest({ ...observation, startedAt: 2_001, endedAt: 3_000 }, [entry]),
    false,
  );
  assert.equal(profileVisitInterest({ ...observation, videoId: "second" }, [entry]), false);
});

test("interest is isolated to the visitor, professional, video and measurement permission", () => {
  for (const change of [
    { canonicalVisitorId: "other" },
    { professionalId: "other" },
    { videoId: "other" },
    { measurementAllowed: false },
    { eventId: "" },
    { occurredAt: 999 },
    { occurredAt: 2_001 },
    { occurredAt: NaN },
  ])
    assert.equal(profileVisitInterest(observation, [{ ...entry, ...change }]), false);
});

test("repeated events remain a single boolean signal and invalid observations fail closed", () => {
  assert.equal(profileVisitInterest(observation, [entry, entry]), true);
  assert.equal(profileVisitInterest({ ...observation, endedAt: 999 }, [entry]), false);
  assert.equal(profileVisitInterest({ ...observation, canonicalVisitorId: "" }, [entry]), false);
  assert.equal(profileVisitInterest(observation, []), false);
});
