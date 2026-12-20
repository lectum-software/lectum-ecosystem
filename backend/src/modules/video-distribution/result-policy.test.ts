import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type ConfirmedContact,
  projectContactResults as projectSinceActivation,
  summarizeResults,
} from "./result-policy";

const projectContactResults = (contacts: readonly ConfirmedContact[]) =>
  projectSinceActivation(contacts, 0);

test("missing activation is disabled and invalid activation cannot silently reset counters", () => {
  assert.equal(projectSinceActivation([contact()], null).size, 0);
  for (const start of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => projectSinceActivation([], start));
  }
});

test("historical contacts do not consume the first five results or mutate reports", () => {
  const history = Array.from({ length: 6 }, (_, index) =>
    contact({ eventId: String(index), canonicalVisitorId: String(index), occurredAt: index }),
  );
  const before = structuredClone(history);
  assert.equal(projectSinceActivation(history, 100).size, 0);
  const result = projectSinceActivation(
    [...history, contact({ eventId: "new", occurredAt: 100 })],
    100,
  );
  assert.equal(result.get("professional-1")?.uniqueResults, 1);
  assert.equal(result.get("professional-1")?.hasInitialPriority, true);
  assert.deepEqual(history, before);
});

test("replayed historical event does not become a new result after activation", () => {
  const events = [contact({ occurredAt: 10 }), contact({ occurredAt: 110 })];
  assert.equal(projectSinceActivation(events, 100).size, 0);
  assert.equal(projectSinceActivation(events.toReversed(), 100).size, 0);
});

const contact = (overrides: Partial<ConfirmedContact> = {}): ConfirmedContact => ({
  eventId: "event-1",
  professionalId: "professional-1",
  canonicalVisitorId: "visitor-1",
  occurredAt: 1,
  confirmed: true,
  measurementAllowed: true,
  selfContact: false,
  ...overrides,
});

test("retry and repeated contact never create another result, even after 30 days", () => {
  const first = contact();
  const repeated = contact({ eventId: "event-2", occurredAt: 365 * 86400000 });
  const result = projectContactResults([...Array(10).fill(first), repeated]);
  assert.equal(result.get("professional-1")?.uniqueResults, 1);
});

test("only confirmed, permitted, identified, non-self contacts count", () => {
  for (const change of [
    { confirmed: false },
    { measurementAllowed: false },
    { selfContact: true },
    { canonicalVisitorId: null },
    { canonicalVisitorId: "" },
    { occurredAt: Number.NaN },
    { occurredAt: -1 },
    { professionalId: "" },
    { eventId: "" },
  ]) {
    assert.equal(projectContactResults([contact(change)]).size, 0);
  }
});

test("three new visitors finish a round; five finish global launch priority", () => {
  const events = Array.from({ length: 6 }, (_, index) =>
    contact({ eventId: String(index), canonicalVisitorId: String(index), occurredAt: index + 1 }),
  );
  assert.deepEqual(projectContactResults(events.slice(0, 3)).get("professional-1"), {
    uniqueResults: 3,
    completedRounds: 1,
    resultsInRound: 0,
    hasInitialPriority: true,
    lastRoundCompletedAt: 3,
  });
  assert.deepEqual(projectContactResults(events.slice(0, 5)).get("professional-1"), {
    uniqueResults: 5,
    completedRounds: 1,
    resultsInRound: 2,
    hasInitialPriority: false,
    lastRoundCompletedAt: 3,
  });
  assert.equal(projectContactResults(events).get("professional-1")?.lastRoundCompletedAt, 6);
});

test("arrival order does not change first-contact time or round completion", () => {
  const events = [
    contact({ eventId: "late", occurredAt: 90 }),
    contact({ eventId: "first", occurredAt: 10 }),
    contact({ eventId: "second", canonicalVisitorId: "v2", occurredAt: 20 }),
    contact({ eventId: "third", canonicalVisitorId: "v3", occurredAt: 30 }),
  ];
  const forward = projectContactResults(events);
  assert.deepEqual(forward, projectContactResults(events.toReversed()));
  assert.equal(forward.get("professional-1")?.lastRoundCompletedAt, 30);
});

test("deduplication is by visitor AND professional, not visitor alone", () => {
  const events = [contact(), contact({ eventId: "other", professionalId: "professional-2" })];
  assert.equal(projectContactResults(events).size, 2);
});

test("canonical identity supplied by repository unifies surfaces and devices", () => {
  const events = ["feed", "profile", "reels"].map((eventId) => contact({ eventId }));
  assert.equal(projectContactResults(events).get("professional-1")?.uniqueResults, 1);
});

test("empty state and invalid summary timestamps", () => {
  assert.equal(summarizeResults([]).hasInitialPriority, true);
  assert.equal(summarizeResults([]).lastRoundCompletedAt, null);
  assert.throws(() => summarizeResults([Number.POSITIVE_INFINITY]));
});
