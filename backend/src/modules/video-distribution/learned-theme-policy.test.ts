import assert from "node:assert/strict";
import test from "node:test";
import { type BatchInput, type DistributionProfessional, selectNextBatch } from "./batch-policy";
import { DistributionBatchResume } from "./batch-resume-service";

const professional = (
  id: string,
  theme: string,
  initialPriority = false,
): DistributionProfessional => ({
  id,
  initialPriority,
  eligible: true,
  videos: [
    { id, postId: id, kind: "original", communitySlug: theme, available: true, relevant: true },
  ],
});
const input = (changes: Partial<BatchInput> = {}): BatchInput => ({
  professionals: [
    ...["A", "B", "C", "D", "E"].map((id) => professional(id, "chosen")),
    professional("F", "learned"),
    professional("G", "learned"),
  ],
  previous: [],
  seenVideoIds: new Set(),
  skippedVideoIds: new Set(),
  hiddenProfessionalIds: new Set(),
  contactedProfessionalIds: new Set(),
  recentPostIds: [],
  preferredCommunitySlugs: ["chosen"],
  learnedCommunitySlugs: ["learned"],
  ...changes,
});
const ids = (data: BatchInput) => selectNextBatch(data).members.map((m) => m.professionalId);

test("permission withdrawn after theme lookup discards behavioral priority", async () => {
  const service = new DistributionBatchResume({
    list: async () => ({ permitted: false, professionalIds: new Set<string>() }),
  });
  const result = await service.next(
    { userId: "visitor", visitorKey: null, measurementAllowed: true },
    input(),
  );
  assert.deepEqual(
    result.members.map((member) => member.professionalId),
    ["A", "B", "C", "D", "E"],
  );
});

test("one learned new slot, not five; remaining choices preserve the explicit theme", () => {
  assert.deepEqual(ids(input()), ["F", "A", "B", "C", "D"]);
});
test("interest continuations precede the learned slot and five continuations leave no slot", () => {
  const previous = ["A", "B", "C", "D", "E"].map((professionalId) => ({
    professionalId,
    signal: "interested" as const,
    interestedBatches: 1,
    weakBatches: 0,
  }));
  assert.deepEqual(ids(input({ previous: previous.slice(0, 2) })), ["A", "B", "F", "C", "D"]);
  assert.deepEqual(ids(input({ previous })), ["A", "B", "C", "D", "E"]);
});
test("hidden, contacted and consumed candidates cannot receive a learned slot", () => {
  assert.deepEqual(ids(input({ hiddenCommunitySlugs: new Set(["learned"]) })), [
    "A",
    "B",
    "C",
    "D",
    "E",
  ]);
  assert.deepEqual(
    ids(input({ hiddenProfessionalIds: new Set(["F"]), contactedProfessionalIds: new Set(["G"]) })),
    ["A", "B", "C", "D", "E"],
  );
  assert.deepEqual(ids(input({ seenVideoIds: new Set(["F", "G"]) })), ["A", "B", "C", "D", "E"]);
});
test("learned themes share, rather than duplicate, the launch reserve", () => {
  const data = input();
  data.professionals = data.professionals.map((p) => ({ ...p, initialPriority: true }));
  const result = selectNextBatch(data);
  assert.equal(result.members.filter((m) => m.reason === "launch").length, 1);
  assert.equal(result.members.length, 5);
});
test("missing, explicit duplicate and hidden learned themes fall back without losing slots", () => {
  assert.deepEqual(ids(input({ learnedCommunitySlugs: [] })), ["A", "B", "C", "D", "E"]);
  assert.deepEqual(ids(input({ learnedCommunitySlugs: ["chosen"] })), ["A", "B", "C", "D", "E"]);
  assert.deepEqual(ids(input({ learnedCommunitySlugs: ["missing", "learned", "learned"] })), [
    "F",
    "A",
    "B",
    "C",
    "D",
  ]);
});
test("historical learned videos do not displace unseen videos and post spacing still applies", () => {
  const data = input();
  data.professionals = data.professionals.map((p) =>
    p.id === "F" || p.id === "G"
      ? { ...p, videos: p.videos.map((v) => ({ ...v, history: "seen" as const })) }
      : p,
  );
  assert.deepEqual(ids(data), ["A", "B", "C", "D", "E"]);
  assert.deepEqual(ids(input({ recentPostIds: ["F", "G"] })), ["A", "B", "C", "D", "E"]);
});
