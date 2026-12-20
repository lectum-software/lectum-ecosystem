import assert from "node:assert/strict";
import { test } from "node:test";
import {
  attributeProfileContact,
  PROFILE_ATTRIBUTION_WINDOW_MS,
  type VideoProfileEntry,
} from "./attribution-policy";
import { type ConfirmedContact, projectContactResults } from "./result-policy";

const entry = (overrides: Partial<VideoProfileEntry> = {}): VideoProfileEntry => ({
  eventId: "entry-1",
  videoId: "video-1",
  professionalId: "professional-1",
  canonicalVisitorId: "visitor-1",
  occurredAt: 1_000,
  measurementAllowed: true,
  ...overrides,
});
const contact = (overrides: Partial<ConfirmedContact> = {}): ConfirmedContact => ({
  eventId: "contact-1",
  professionalId: "professional-1",
  canonicalVisitorId: "visitor-1",
  occurredAt: 2_000,
  confirmed: true,
  measurementAllowed: true,
  selfContact: false,
  ...overrides,
});

test("profile conversion uses the video that opened the profile", () => {
  assert.deepEqual(attributeProfileContact(contact(), [entry()]), {
    videoId: "video-1",
    profileEntryId: "entry-1",
  });
});

test("latest video entry replaces attribution without depending on arrival order", () => {
  const newer = entry({ eventId: "entry-2", videoId: "video-2", occurredAt: 1_500 });
  for (const entries of [
    [entry(), newer],
    [newer, entry(), newer],
  ]) {
    assert.deepEqual(attributeProfileContact(contact(), entries), {
      videoId: "video-2",
      profileEntryId: "entry-2",
    });
  }
});

test("return visits retain attribution up to exactly twenty-four hours", () => {
  assert.ok(
    attributeProfileContact(contact({ occurredAt: 1_000 + PROFILE_ATTRIBUTION_WINDOW_MS }), [
      entry(),
    ]),
  );
  assert.equal(
    attributeProfileContact(contact({ occurredAt: 1_001 + PROFILE_ATTRIBUTION_WINDOW_MS }), [
      entry(),
    ]),
    null,
  );
});

test("expired attribution does not discard a professional result", () => {
  const click = contact({ occurredAt: 1_001 + PROFILE_ATTRIBUTION_WINDOW_MS });
  assert.equal(attributeProfileContact(click, [entry()]), null);
  assert.equal(projectContactResults([click], 0).get("professional-1")?.uniqueResults, 1);
});

test("profile navigation alone is not a result and modal opening is not confirmation", () => {
  assert.equal(attributeProfileContact(contact({ confirmed: false }), [entry()]), null);
  assert.equal(projectContactResults([], 0).size, 0);
});

test("other professionals, visitors and future entries cannot receive attribution", () => {
  for (const overrides of [
    { professionalId: "other" },
    { canonicalVisitorId: "other" },
    { occurredAt: 2_001 },
    { occurredAt: NaN },
    { videoId: "" },
    { eventId: "" },
    { measurementAllowed: false },
  ]) {
    assert.equal(attributeProfileContact(contact(), [entry(overrides)]), null);
  }
});

test("privacy, identity and self-contact gates also apply to attribution", () => {
  for (const overrides of [
    { canonicalVisitorId: null },
    { measurementAllowed: false },
    { selfContact: true },
    { occurredAt: Infinity },
    { professionalId: "" },
  ]) {
    assert.equal(attributeProfileContact(contact(overrides), [entry()]), null);
  }
});

test("unattributed contact and equal timestamp navigation are deterministic", () => {
  assert.equal(attributeProfileContact(contact(), []), null);
  const entries = [entry({ eventId: "b", videoId: "b" }), entry({ eventId: "a", videoId: "a" })];
  assert.deepEqual(
    attributeProfileContact(contact(), entries),
    attributeProfileContact(contact(), entries.toReversed()),
  );
});
