import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type BatchInput,
  type BatchMember,
  type DistributionProfessional,
  type DistributionVideo,
  type PreviousMember,
  selectNextBatch,
} from "./batch-policy";

const video = (id: string, changes: Partial<DistributionVideo> = {}): DistributionVideo => ({
  id,
  kind: "response",
  postId: id,
  available: true,
  relevant: true,
  ...changes,
});
const professional = (
  id: string,
  changes: Partial<DistributionProfessional> = {},
): DistributionProfessional => ({
  id,
  eligible: true,
  initialPriority: false,
  videos: [video(id)],
  ...changes,
});
const input = (changes: Partial<BatchInput> = {}): BatchInput => ({
  professionals: ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"].map((id) => professional(id)),
  previous: [],
  seenVideoIds: new Set(),
  skippedVideoIds: new Set(),
  hiddenProfessionalIds: new Set(),
  contactedProfessionalIds: new Set(),
  recentPostIds: [],
  launchSlots: 0,
  ...changes,
});
const previous = (id: string, changes: Partial<PreviousMember> = {}): PreviousMember => ({
  professionalId: id,
  interestedBatches: 0,
  weakBatches: 0,
  signal: "not_interested",
  ...changes,
});

test("approved default reserves only one new launch slot", () => {
  const result = selectNextBatch(
    input({
      launchSlots: undefined,
      professionals: [
        ...["A", "B", "C", "D", "E"].map((id) => professional(id)),
        professional("N1", { initialPriority: true }),
        professional("N2", { initialPriority: true }),
      ],
    }),
  );
  assert.equal(result.status, "ready");
  assert.deepEqual(
    result.members.map((member) => member.professionalId),
    ["N1", "A", "B", "C", "D"],
  );
  assert.equal(result.members.filter((member) => member.reason === "launch").length, 1);
});
const members = (data: BatchInput): BatchMember[] => {
  const result = selectNextBatch(data);
  assert.equal(result.status, "ready");
  return result.members;
};
const ids = (data: BatchInput) => members(data).map((item) => item.professionalId);

const themed = (id: string, communitySlug: string, initialPriority = false) =>
  professional(id, { initialPriority, videos: [video(id, { communitySlug })] });

test("prior visits reorder the catalog but never permanently remove videos", () => {
  const professionals = [
    professional("A", { videos: [video("a", { history: "seen" })] }),
    professional("B", { videos: [video("b", { history: "skipped" })] }),
    professional("C"),
  ];
  assert.deepEqual(ids(input({ professionals })), ["C", "B", "A"]);
  assert.deepEqual(ids(input({ professionals, skippedVideoIds: new Set(["C", "b"]) })), ["A"]);
  assert.deepEqual(ids(input({ professionals, seenVideoIds: new Set(["C", "b", "a"]) })), []);
});

test("unseen outside the preferred queue precedes seen continuation and launch", () => {
  const professionals = [
    professional("A", { videos: [video("a", { history: "seen" })] }),
    professional("N", { initialPriority: true, videos: [video("n", { history: "seen" })] }),
    ...["B", "C", "D", "E", "F"].map((id) => professional(id)),
  ];
  assert.deepEqual(
    ids(
      input({
        professionals,
        launchSlots: 1,
        previous: [previous("A", { signal: "interested", interestedBatches: 2 })],
      }),
    ),
    ["B", "C", "D", "E", "F"],
  );
});

test("history bands keep one launch reserve and the same professional only once", () => {
  const result = members(
    input({
      launchSlots: 1,
      professionals: [
        professional("A", { videos: [video("a-old", { history: "seen" }), video("a-new")] }),
        professional("B", { initialPriority: true }),
        professional("C", { initialPriority: true, videos: [video("c", { history: "skipped" })] }),
        professional("D", { videos: [video("d", { history: "seen" })] }),
      ],
    }),
  );
  assert.deepEqual(
    result.map((member) => member.videoId),
    ["B", "a-new", "c", "d"],
  );
  assert.equal(result.filter((member) => member.reason === "launch").length, 1);
});

test("interest is retained within the fresh band and historical tiers do not reset it", () => {
  const result = members(
    input({
      professionals: [
        professional("A", { videos: [video("a", { history: "skipped" })] }),
        professional("B"),
        professional("C"),
      ],
      previous: [
        previous("A", { signal: "interested", interestedBatches: 2 }),
        previous("C", { signal: "interested", interestedBatches: 1 }),
      ],
    }),
  );
  assert.deepEqual(
    result.map((member) => member.professionalId),
    ["C", "B", "A"],
  );
  assert.equal(result[2].interestedBatches, 3);
});

test("hidden themes override selection and interest without excluding the professional elsewhere", () => {
  const data = input({
    preferredCommunitySlugs: ["hidden"],
    hiddenCommunitySlugs: new Set(["hidden"]),
    professionals: [
      professional("A", {
        videos: [
          video("a-hidden", { communitySlug: "hidden" }),
          video("a-other", { communitySlug: "other" }),
        ],
      }),
      themed("B", "hidden"),
      themed("C", "other"),
    ],
    previous: [previous("A", { signal: "interested", interestedBatches: 1 })],
  });
  assert.deepEqual(
    members(data).map((member) => member.videoId),
    ["a-other", "C"],
  );
  assert.equal(data.professionals[0].videos.length, 2);
  assert.ok(
    members({ ...data, hiddenCommunitySlugs: undefined }).some(
      (member) => member.videoId === "a-hidden",
    ),
  );
});

test("an unobserved member with only hidden themes does not stall the next batch", () => {
  const data = input({
    hiddenCommunitySlugs: new Set(["hidden"]),
    professionals: [themed("A", "hidden"), themed("B", "other")],
    previous: [previous("A", { signal: "pending" })],
  });
  assert.deepEqual(ids(data), ["B"]);
});

test("chosen themes alternate new slots before unrelated queue members", () => {
  const data = input({
    preferredCommunitySlugs: ["a", "b"],
    professionals: [
      themed("outside", "c"),
      themed("a1", "a"),
      themed("a2", "a"),
      themed("a3", "a"),
      themed("b1", "b"),
      themed("b2", "b"),
    ],
  });
  assert.deepEqual(ids(data), ["a1", "b1", "a2", "b2", "a3"]);
  assert.deepEqual(ids({ ...data, afterPreferredCommunitySlug: "a" }), [
    "b1",
    "a1",
    "b2",
    "a2",
    "a3",
  ]);
  assert.equal(data.professionals[0].id, "outside");
});

test("theme choice preserves interest and only fills missing preferred slots from outside", () => {
  assert.deepEqual(
    ids(
      input({
        preferredCommunitySlugs: ["a", "b"],
        previous: [previous("kept", { signal: "interested" })],
        professionals: [
          themed("kept", "c"),
          themed("outside", "c"),
          themed("a1", "a"),
          themed("b1", "b"),
        ],
      }),
    ),
    ["kept", "a1", "b1", "outside"],
  );
});

test("theme filtering selects the best eligible video within that theme", () => {
  const result = members(
    input({
      preferredCommunitySlugs: ["a"],
      professionals: [
        professional("A", {
          videos: [video("other", { communitySlug: "b" }), video("chosen", { communitySlug: "a" })],
        }),
      ],
    }),
  );
  assert.equal(result[0].videoId, "chosen");
});

test("seen, skipped, hidden and contacted choices do not block theme fallback", () => {
  assert.deepEqual(
    ids(
      input({
        preferredCommunitySlugs: ["a"],
        professionals: ["seen", "skipped", "hidden", "contacted"]
          .map((id) => themed(id, "a"))
          .concat(themed("outside", "b")),
        seenVideoIds: new Set(["seen"]),
        skippedVideoIds: new Set(["skipped"]),
        hiddenProfessionalIds: new Set(["hidden"]),
        contactedProfessionalIds: new Set(["contacted"]),
      }),
    ),
    ["outside"],
  );
});

test("launch reserve stays within eligible chosen themes and never displaces continuation", () => {
  const result = members(
    input({
      launchSlots: 1,
      preferredCommunitySlugs: ["a", "b"],
      previous: [previous("kept", { signal: "interested" })],
      professionals: [
        themed("kept", "c"),
        themed("outside-launch", "c", true),
        themed("a1", "a"),
        themed("a2", "a"),
        themed("a-launch", "a", true),
        themed("b1", "b"),
        themed("b-launch", "b", true),
      ],
    }),
  );
  assert.deepEqual(
    result.map((member) => member.professionalId),
    ["kept", "a-launch", "b1", "a1", "b-launch"],
  );
  assert.equal(result.filter((member) => member.reason === "launch").length, 1);
});

test("unavailable observations preserve interest without incrementing or resetting counters", () => {
  for (const weakBatches of [0, 1]) {
    const result = members(
      input({
        previous: [previous("A", { signal: "unavailable", interestedBatches: 2, weakBatches })],
      }),
    );
    assert.equal(result[0].professionalId, "A");
    assert.equal(result[0].interestedBatches, 2);
    assert.equal(result[0].weakBatches, weakBatches);
  }
});

test("unavailable observations without prior interest do not invent continuation", () => {
  assert.deepEqual(
    ids(
      input({
        previous: [previous("A", { signal: "unavailable" })],
      }),
    ),
    ["B", "C", "D", "E", "F"],
  );
});

test("pending members without usable content cannot stall new candidates", () => {
  for (const videos of [
    [],
    [video("A", { available: false })],
    [video("A", { relevant: false })],
  ]) {
    assert.deepEqual(
      ids(
        input({
          professionals: [professional("A", { videos }), professional("B")],
          previous: [previous("A", { signal: "pending" })],
        }),
      ),
      ["B"],
    );
  }
  for (const consumed of [{ seenVideoIds: new Set(["A"]) }, { skippedVideoIds: new Set(["A"]) }]) {
    assert.equal(
      selectNextBatch(
        input({
          ...consumed,
          previous: [previous("A", { signal: "pending" })],
        }),
      ).status,
      "ready",
    );
  }
});

test("pending interest still waits when it could unlock a presentation", () => {
  assert.equal(
    selectNextBatch(
      input({
        professionals: [
          professional("A", { videos: [video("intro", { kind: "presentation", postId: null })] }),
        ],
        previous: [previous("A", { signal: "pending", interestedBatches: 1 })],
      }),
    ).status,
    "pending",
  );
});

test("first batch follows queue; no interest replaces all five", () => {
  assert.deepEqual(ids(input()), ["A", "B", "C", "D", "E"]);
  assert.deepEqual(ids(input({ previous: ["A", "B", "C", "D", "E"].map((id) => previous(id)) })), [
    "F",
    "G",
    "H",
    "I",
    "J",
  ]);
});

test("interest retains professional with unseen content and fills other slots", () => {
  const data = input({
    professionals: [
      professional("A", { videos: [video("A"), video("A2")] }),
      professional("B"),
      professional("C"),
    ],
    previous: [previous("A", { signal: "interested" })],
    seenVideoIds: new Set(["A"]),
  });
  const batch = members(data);
  assert.equal(batch[0].videoId, "A2");
  assert.equal(batch[0].interestedBatches, 1);
  assert.equal(batch[0].reason, "continuation");
  assert.equal(batch.length, 3);
});

test("one weak follow-up is allowed, second weak follow-up replaces", () => {
  assert.equal(
    members(input({ previous: [previous("A", { interestedBatches: 1 })] }))[0].weakBatches,
    1,
  );
  assert.ok(
    !ids(input({ previous: [previous("A", { interestedBatches: 1, weakBatches: 1 })] })).includes(
      "A",
    ),
  );
  assert.equal(
    members(
      input({
        previous: [previous("A", { interestedBatches: 1, weakBatches: 1, signal: "interested" })],
      }),
    )[0].weakBatches,
    0,
  );
});

test("pending observation is not rejection; contacted professional does not hold batch open", () => {
  const data = input({ previous: [previous("A", { signal: "pending" })] });
  assert.equal(selectNextBatch(data).status, "pending");
  assert.ok(!ids({ ...data, contactedProfessionalIds: new Set(["A"]) }).includes("A"));
});

test("third batch can use presentation without creating a sixth slot or fake post", () => {
  const data = input({
    professionals: [
      professional("A", {
        videos: [video("A2"), video("intro", { kind: "presentation", postId: null })],
      }),
      ...["B", "C", "D", "E", "F"].map((id) => professional(id)),
    ],
    previous: [previous("A", { interestedBatches: 1, signal: "interested" })],
  });
  const batch = members(data);
  assert.equal(batch.length, 5);
  assert.equal(batch[0].videoId, "intro");
  assert.equal(batch[0].postId, null);
  assert.equal(batch[0].reason, "presentation");
  assert.equal(members({ ...data, seenVideoIds: new Set(["intro"]) })[0].videoId, "A2");
});

test("presentation alone cannot enter first community batch", () => {
  assert.deepEqual(
    ids(
      input({
        professionals: [
          professional("A", { videos: [video("intro", { kind: "presentation", postId: null })] }),
        ],
      }),
    ),
    [],
  );
});

test("hidden/contacted/ineligible professionals and unavailable videos are skipped", () => {
  const data = input({
    professionals: [
      professional("A"),
      professional("B"),
      professional("C", { eligible: false }),
      professional("D", { videos: [video("D", { available: false })] }),
      professional("E"),
    ],
    hiddenProfessionalIds: new Set(["A"]),
    contactedProfessionalIds: new Set(["B"]),
  });
  assert.deepEqual(ids(data), ["E"]);
});

test("all consumed or skipped videos cause candidate to be passed, not repeated", () => {
  assert.deepEqual(
    ids(
      input({
        professionals: [professional("A"), professional("B"), professional("C")],
        seenVideoIds: new Set(["A"]),
        skippedVideoIds: new Set(["B"]),
      }),
    ),
    ["C"],
  );
});

test("five other posts separate appearances of the same post", () => {
  const professionals = [professional("A", { videos: [video("reply", { postId: "original" })] })];
  assert.deepEqual(
    ids(input({ professionals, recentPostIds: ["original", "1", "2", "3", "4"] })),
    [],
  );
  assert.deepEqual(
    ids(input({ professionals, recentPostIds: ["original", "1", "2", "3", "4", "5"] })),
    ["A"],
  );
  assert.deepEqual(
    ids(
      input({
        professionals: [
          ...professionals,
          professional("B", { videos: [video("other", { postId: "original" })] }),
        ],
      }),
    ),
    ["A"],
  );
});

test("launch reserve uses only new slots and cannot displace retained interest", () => {
  const data = input({
    professionals: [
      ...["A", "B", "C", "D", "E"].map((id) => professional(id)),
      professional("new", { initialPriority: true }),
    ],
    previous: ["A", "B", "C", "D", "E"].map((id) => previous(id, { signal: "interested" })),
    launchSlots: 1,
  });
  assert.deepEqual(ids(data), ["A", "B", "C", "D", "E"]);
  assert.deepEqual(ids({ ...data, previous: data.previous.slice(0, 1) }), [
    "A",
    "new",
    "B",
    "C",
    "D",
  ]);
});

test("launch cap and duplicate entries cannot multiply opportunities", () => {
  const data = input({
    professionals: [
      professional("N1", { initialPriority: true }),
      professional("N2", { initialPriority: true }),
      professional("A"),
      professional("A"),
      professional("B"),
    ],
    launchSlots: 1,
  });
  assert.deepEqual(ids(data), ["N1", "N2", "A", "B"]);
  assert.equal(members(data).filter((member) => member.reason === "launch").length, 1);
});

test("an ineligible previous member cannot stall the next batch", () => {
  assert.deepEqual(
    ids(
      input({
        professionals: [professional("B")],
        previous: [previous("A", { signal: "pending" })],
      }),
    ),
    ["B"],
  );
});

test("local exclusion does not mutate global inputs or other visitor selection", () => {
  const data = input();
  assert.deepEqual(ids({ ...data, hiddenProfessionalIds: new Set(["A"]) }), [
    "B",
    "C",
    "D",
    "E",
    "F",
  ]);
  assert.deepEqual(ids(data), ["A", "B", "C", "D", "E"]);
  assert.equal(data.seenVideoIds.size, 0);
});

test("invalid configuration and counters are rejected", () => {
  for (const launchSlots of [-1, 2, 6, 1.2, Number.NaN])
    assert.throws(() => selectNextBatch(input({ launchSlots })));
  assert.throws(() =>
    selectNextBatch(input({ previous: [previous("A", { interestedBatches: -1 })] })),
  );
});
