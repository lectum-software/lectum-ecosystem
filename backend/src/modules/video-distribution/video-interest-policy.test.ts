import assert from "node:assert/strict";
import test from "node:test";
import type { RetentionInterval } from "./retention-policy";
import {
  auxiliaryInterestRate,
  retentionSignal,
  smoothAuxiliaryInterest,
  VIDEO_ACTION_WEIGHTS,
  type VideoInterestEvidence,
} from "./video-interest-policy";
import { rankVideosByPerformance } from "./video-ranking-policy";

const evidence = (opportunities = 100): VideoInterestEvidence => ({
  contextKey: "home:original",
  opportunities,
  actions: { useful: 0, save: 0, profileVisit: 0, share: 0, favoriteProfessional: 0 },
  retention: { 25: 0, 50: 0, 75: 0, 100: 0 },
});
const sample = (endMs: number, overrides: Partial<RetentionInterval> = {}): RetentionInterval => ({
  startMs: 0,
  endMs,
  mediaStartMs: 0,
  mediaEndMs: endMs,
  visibleFraction: 0.8,
  playing: true,
  buffering: false,
  documentVisible: true,
  ...overrides,
});
const performance = (videoId: string, interest: VideoInterestEvidence, conversions = 0) => ({
  videoId,
  interest,
  conversion: {
    contextKey: interest.contextKey,
    opportunities: interest.opportunities,
    conversions,
  },
});

test("action weights match approval and actions are normalized by opportunities", () => {
  assert.deepEqual(VIDEO_ACTION_WEIGHTS, {
    useful: 0.1,
    save: 0.2,
    profileVisit: 0.2,
    share: 0.3,
    favoriteProfessional: 0.6,
    validWhatsapp: 1,
  });
  for (const action of [
    "useful",
    "save",
    "profileVisit",
    "share",
    "favoriteProfessional",
  ] as const) {
    const small = evidence(10);
    small.actions = { ...small.actions, [action]: 5 };
    const large = evidence(100);
    large.actions = { ...large.actions, [action]: 50 };
    assert.equal(auxiliaryInterestRate(small), VIDEO_ACTION_WEIGHTS[action] / 2);
    assert.equal(auxiliaryInterestRate(large), auxiliaryInterestRate(small));
  }
});

test("retention credits only highest completed tier and keeps interest separate", () => {
  for (const [ms, tier, weight] of [
    [24999, 0, 0],
    [25000, 25, 0.1],
    [49999, 25, 0.1],
    [50000, 50, 0.2],
    [75000, 75, 0.3],
    [100000, 100, 0.4],
  ]) {
    const result = retentionSignal([sample(ms)], 100000);
    assert.equal(result.tier, tier);
    assert.equal(result.weight, weight);
  }
  const short = retentionSignal([sample(5000)], 10000);
  assert.equal(short.weight, 0.2);
  assert.equal(short.interested, false);
  const long = retentionSignal([sample(60000)], 420000);
  assert.equal(long.weight, 0);
  assert.equal(long.interested, true);
});

test("invalid visibility, hidden, pause, buffering and seek gaps earn no completion", () => {
  for (const state of [
    { visibleFraction: 0.79 },
    { documentVisible: false },
    { playing: false },
    { buffering: true },
  ])
    assert.equal(retentionSignal([sample(100000, state)], 100000).weight, 0);
  assert.equal(
    retentionSignal([sample(1000, { mediaStartMs: 99000, mediaEndMs: 100000 })], 100000).weight,
    0,
  );
  const first = sample(25000);
  const replay = sample(50000, { startMs: 25000, mediaEndMs: 25000 });
  assert.equal(retentionSignal([first, first, replay], 100000).weight, 0.1);
});

test("exclusive retention cohorts reject cumulative milestones and malformed counts", () => {
  const input = evidence(1);
  input.retention = { 25: 0, 50: 0, 75: 0, 100: 1 };
  assert.equal(auxiliaryInterestRate(input), 0.4);
  assert.throws(() =>
    auxiliaryInterestRate({ ...input, retention: { 25: 1, 50: 1, 75: 1, 100: 1 } }),
  );
  for (const count of [-1, 1.5, NaN, Infinity, 2])
    assert.throws(() =>
      auxiliaryInterestRate({ ...input, actions: { ...input.actions, useful: count } }),
    );
  assert.equal(auxiliaryInterestRate(evidence(0)), null);
});

test("small samples are smoothed with the independent context prior", () => {
  const baseline = evidence();
  const tiny = evidence(1);
  tiny.actions = { ...tiny.actions, favoriteProfessional: 1 };
  assert.ok(Math.abs(smoothAuxiliaryInterest(tiny, baseline)! - 0.6 / 31) < 1e-12);
  assert.equal(smoothAuxiliaryInterest(evidence(0), baseline), 0);
  assert.equal(smoothAuxiliaryInterest(tiny, evidence(0)), null);
  assert.throws(() => smoothAuxiliaryInterest(tiny, { ...baseline, contextKey: "other" }));
  for (const weight of [0, -1, NaN, Infinity])
    assert.throws(() => smoothAuxiliaryInterest(tiny, baseline, weight));
});

test("conversion remains primary; approved interest breaks ties, without mutating evidence", () => {
  const favorite = evidence();
  favorite.actions = { ...favorite.actions, favoriteProfessional: 100 };
  const weak = performance("auxiliary", favorite, 1);
  const contact = performance("contact", evidence(), 10);
  const reference = performance("reference", evidence(), 5);
  const snapshot = structuredClone([weak, contact]);
  assert.deepEqual(rankVideosByPerformance([weak, contact], reference), ["contact", "auxiliary"]);
  assert.deepEqual([weak, contact], snapshot);
  assert.deepEqual(
    rankVideosByPerformance([performance("plain", evidence(), 1), weak], reference),
    ["auxiliary", "plain"],
  );
});

test("unknown evidence preserves order and mismatched cohorts are rejected", () => {
  const a = performance("a", evidence(0));
  const b = performance("b", evidence(0));
  assert.deepEqual(rankVideosByPerformance([a, b], performance("reference", evidence(0))), [
    "a",
    "b",
  ]);
  assert.throws(() => rankVideosByPerformance([a, a], b));
  assert.throws(() =>
    rankVideosByPerformance([{ ...a, conversion: { ...a.conversion, opportunities: 1 } }], b),
  );
});
