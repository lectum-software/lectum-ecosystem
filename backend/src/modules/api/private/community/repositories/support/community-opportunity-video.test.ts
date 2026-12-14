import assert from "node:assert/strict";
import { test } from "node:test";
import prisma from "@/infra/database/prisma";
import {
  communityOpportunityScore,
  emptyCommunityPostSortMetrics,
  type PostResult,
  sortCommunityPostResults,
} from "./community-feed";
import { getCommunityPostSortMetrics } from "./community-ranking";

const now = Date.now();
const post = (id: string, days: number) =>
  ({
    id,
    createdAt: new Date(now - days * 86_400_000),
    status: "publicado",
    author: { role: "paciente" },
  }) as PostResult;

test("text-only professional coverage ranks above one video at comparable ages", () => {
  const textOnly = post("text-only", 2);
  const video = post("video", 1);
  const textMetrics = { ...emptyCommunityPostSortMetrics(), psychologist_replies_count: 12 };
  const videoMetrics = {
    ...emptyCommunityPostSortMetrics(),
    psychologist_replies_count: 1,
    psychologist_video_replies_count: 1,
  };
  assert.deepEqual(
    sortCommunityPostResults(
      [video, textOnly],
      "opportunities",
      "all",
      new Map([
        [textOnly.id, textMetrics],
        [video.id, videoMetrics],
      ]),
    ).map((item) => item.id),
    [textOnly.id, video.id],
  );
  assert.equal(
    communityOpportunityScore(textOnly, textMetrics, now),
    communityOpportunityScore(textOnly, emptyCommunityPostSortMetrics(), now),
  );
});

test("opportunities preserves temporal decay and eligibility within coverage priorities", () => {
  const recentVideo = post("recent-video", 0);
  const oldText = post("old-text", 89);
  const videoMetrics = { ...emptyCommunityPostSortMetrics(), psychologist_video_replies_count: 1 };
  assert.ok(
    communityOpportunityScore(recentVideo, videoMetrics, now) >
      communityOpportunityScore(oldText, emptyCommunityPostSortMetrics(), now),
  );
  assert.deepEqual(
    sortCommunityPostResults(
      [recentVideo, oldText],
      "opportunities",
      "all",
      new Map([[recentVideo.id, videoMetrics]]),
    ).map((item) => item.id),
    [oldText.id, recentVideo.id],
  );
  const a = post("a", 2);
  const b = post("b", 2);
  const metrics = new Map([
    [b.id, { ...emptyCommunityPostSortMetrics(), psychologist_replies_count: 20 }],
  ]);
  assert.deepEqual(
    sortCommunityPostResults(
      [
        a,
        b,
        post("expired", 91),
        { ...a, id: "professional", author: { ...a.author, role: "psicologo" } },
      ],
      "opportunities",
      "all",
      metrics,
    ).map((item) => item.id),
    ["a", "b"],
  );
});

test("unanswered posts precede text replies and high-demand videos before pagination", () => {
  const posts = Array.from({ length: 6 }, (_, i) => post(String(i), 10 - i));
  const metrics = new Map(
    posts.map((item, i) => [
      item.id,
      {
        ...emptyCommunityPostSortMetrics(),
        comments: { week: 0, month: 0, year: i, all: i },
        psychologist_replies_count: i,
        psychologist_video_replies_count: i === 5 ? 1 : 0,
        patient_comments_count: i * 10,
        unique_patient_commenters_count: i,
        latest_patient_comment_at: new Date(now),
      },
    ]),
  );
  for (const period of ["week", "all"] as const) {
    const ranked = sortCommunityPostResults([...posts].reverse(), "opportunities", period, metrics);
    assert.deepEqual(
      ranked.map((item) => item.id),
      ["0", "1", "2", "3", "4", "5"],
    );
    assert.deepEqual(
      ranked.slice(0, 2).map((item) => item.id),
      ["0", "1"],
    );
  }
});

test("equal reply counts retain recency and stable date tie breaks", () => {
  const posts = [post("old", 30), post("a", 1), post("b", 1)];
  assert.deepEqual(
    sortCommunityPostResults(posts, "opportunities", "all", new Map()).map((item) => item.id),
    ["b", "a", "old"],
  );
});

test("patient comments do not count as professional coverage in opportunities", () => {
  const posts = [post("author-comments", 20), post("text-reply", 1), post("video-reply", 0)];
  const metrics = new Map([
    [
      "author-comments",
      {
        ...emptyCommunityPostSortMetrics(),
        comments: { week: 2, month: 2, year: 2, all: 2 },
        patient_comments_count: 2,
        unique_patient_commenters_count: 1,
        latest_patient_comment_at: new Date(now),
      },
    ],
    [
      "text-reply",
      {
        ...emptyCommunityPostSortMetrics(),
        comments: { week: 1, month: 1, year: 1, all: 1 },
        psychologist_replies_count: 1,
      },
    ],
    [
      "video-reply",
      {
        ...emptyCommunityPostSortMetrics(),
        comments: { week: 1, month: 1, year: 1, all: 1 },
        psychologist_replies_count: 1,
        psychologist_video_replies_count: 1,
      },
    ],
  ]);
  for (const period of ["week", "month", "year", "all"] as const) {
    for (const input of [posts, [...posts].reverse()]) {
      const ranked = sortCommunityPostResults(input, "opportunities", period, metrics);
      assert.deepEqual(
        ranked.map((item) => item.id),
        ["author-comments", "text-reply", "video-reply"],
      );
      assert.equal(ranked.slice(0, 1)[0].id, "author-comments");
    }
    assert.equal(
      sortCommunityPostResults(posts, "commented", period, metrics)[0].id,
      "author-comments",
    );
  }
});

test("fewer professional texts win even with many patient comments", () => {
  const posts = [post("one-text", 30), post("two-texts", 0)];
  const metrics = new Map([
    [
      "one-text",
      {
        ...emptyCommunityPostSortMetrics(),
        psychologist_replies_count: 1,
        comments: { week: 101, month: 101, year: 101, all: 101 },
        patient_comments_count: 100,
      },
    ],
    [
      "two-texts",
      {
        ...emptyCommunityPostSortMetrics(),
        psychologist_replies_count: 2,
        comments: { week: 2, month: 2, year: 2, all: 2 },
      },
    ],
  ]);
  assert.deepEqual(
    sortCommunityPostResults(posts, "opportunities", "all", metrics).map((item) => item.id),
    ["one-text", "two-texts"],
  );
});

test("video opportunities rank by videos then professional replies before activity and pagination", () => {
  const posts = [post("two-videos", 0), post("video-texts", 1), post("video-only", 80)];
  const metrics = new Map([
    [
      "two-videos",
      {
        ...emptyCommunityPostSortMetrics(),
        psychologist_video_replies_count: 2,
        psychologist_replies_count: 2,
      },
    ],
    [
      "video-texts",
      {
        ...emptyCommunityPostSortMetrics(),
        psychologist_video_replies_count: 1,
        psychologist_replies_count: 3,
        patient_comments_count: 50,
        unique_patient_commenters_count: 5,
        latest_patient_comment_at: new Date(now),
      },
    ],
    [
      "video-only",
      {
        ...emptyCommunityPostSortMetrics(),
        psychologist_video_replies_count: 1,
        psychologist_replies_count: 1,
        comments: { week: 0, month: 0, year: 100, all: 100 },
      },
    ],
  ]);
  for (const period of ["week", "all"] as const) {
    for (const input of [posts, [...posts].reverse(), [posts[1], posts[0], posts[2]]]) {
      const ranked = sortCommunityPostResults(input, "opportunities", period, metrics);
      assert.deepEqual(
        ranked.map((item) => item.id),
        ["video-only", "video-texts", "two-videos"],
      );
      assert.equal(ranked.slice(0, 1)[0].id, "video-only");
    }
  }
});

test("equivalent video coverage retains temporal score, stable ties and eligibility", () => {
  const posts = [
    post("old", 80),
    post("a", 1),
    post("b", 1),
    post("expired", 91),
    { ...post("removed", 0), status: "removido" },
    { ...post("professional", 0), author: { role: "psicologo" } },
  ] as PostResult[];
  const metrics = new Map(
    posts.map((item) => [
      item.id,
      {
        ...emptyCommunityPostSortMetrics(),
        psychologist_video_replies_count: 1,
        psychologist_replies_count: 3,
      },
    ]),
  );
  assert.deepEqual(
    sortCommunityPostResults(posts, "opportunities", "all", metrics).map((item) => item.id),
    ["b", "a", "old"],
  );
  assert.deepEqual(
    sortCommunityPostResults(posts.slice(0, 3), "new", "all", metrics).map((item) => item.id),
    ["b", "a", "old"],
  );
});

test("patient participation remains a demand signal for equally covered video posts", () => {
  const posts = [post("quiet", 1), post("active", 1)];
  const base = {
    ...emptyCommunityPostSortMetrics(),
    psychologist_video_replies_count: 1,
    psychologist_replies_count: 1,
  };
  const metrics = new Map([
    ["quiet", base],
    [
      "active",
      {
        ...base,
        patient_comments_count: 8,
        unique_patient_commenters_count: 3,
        latest_patient_comment_at: new Date(now),
      },
    ],
  ]);
  assert.deepEqual(
    sortCommunityPostResults(posts, "opportunities", "all", metrics).map((item) => item.id),
    ["active", "quiet"],
  );
});

test("metrics counts only verified active professional videos with media, retaining total replies", async (t) => {
  const profile = {
    cfp_verified_at: new Date(),
    crp_status: "aprovado",
    subscriptions: [{ source: "admin_grant" }],
  };
  const professional = {
    id: "professional",
    role: "psicologo",
    active: true,
    deleted: false,
    psychologist_profile: profile,
  };
  const base = {
    post_id: "post",
    createdAt: new Date(),
    upvotes_count: 0,
    author: professional,
    media_type: "video",
    media_url: "/public/files/posts/media/video.mp4",
  };
  const originalVotes = prisma.post_vote.findMany;
  const originalShares = prisma.post_share.findMany;
  const originalReplies = prisma.post_reply.findMany;
  t.after(() => {
    prisma.post_vote.findMany = originalVotes;
    prisma.post_share.findMany = originalShares;
    prisma.post_reply.findMany = originalReplies;
  });
  prisma.post_vote.findMany = t.mock.fn(async () => []) as unknown as typeof originalVotes;
  prisma.post_share.findMany = t.mock.fn(async () => []) as unknown as typeof originalShares;
  prisma.post_reply.findMany = t.mock.fn(
    async (args: {
      where: { deleted: boolean };
      select: { media_type: boolean; media_url: boolean };
    }) => {
      assert.equal(args.where.deleted, false);
      assert.equal(args.select.media_type, true);
      assert.equal(args.select.media_url, true);
      return [
        base,
        { ...base, media_type: null, media_url: null },
        { ...base, media_type: "image" },
        { ...base, media_url: " " },
        { ...base, author: { ...professional, active: false } },
        { ...base, author: { ...professional, deleted: true } },
        { ...base, author: { ...professional, psychologist_profile: null } },
        {
          ...base,
          author: { ...professional, id: "patient", role: "paciente", psychologist_profile: null },
        },
      ];
    },
  ) as unknown as typeof originalReplies;
  const metrics = (await getCommunityPostSortMetrics(["post"])).get("post");
  assert.equal(metrics?.psychologist_video_replies_count, 1);
  assert.equal(metrics?.psychologist_replies_count, 6);
  assert.equal(metrics?.patient_comments_count, 1);
  assert.equal(metrics?.comments.all, 8);
});
