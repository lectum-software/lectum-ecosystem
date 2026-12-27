import assert from "node:assert/strict";
import test from "node:test";

test("real local catalog is queue ordered without visitor state or measurement writes", {
  skip: process.env.CONTEXTUAL_FEED_REHEARSAL_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_public_rehearsal");
  const { default: db } = await import("@/infra/database/prisma");
  const { CommunityCoreRepository } = await import("../queries/CommunityCoreRepository");
  const { CommunityPostRepository } = await import("../queries/CommunityPostRepository");
  const { DistributionFeedCandidatesRepository } = await import(
    "@/modules/video-distribution/feed-candidates-repository"
  );
  const { DistributionContactResults } = await import(
    "@/modules/video-distribution/contact-results-repository"
  );
  const previousFlag = process.env.VIDEO_DISTRIBUTION_FEED_ENABLED;
  const counts = async () => ({
    visitors: await db.visitor_session.count(),
    states: await db.distribution_feed_state.count(),
    deliveries: await db.distribution_feed_delivery.count(),
    exposures: await db.distribution_video_exposure.count(),
    actions: await db.distribution_video_action.count(),
    entries: await db.distribution_profile_entry.count(),
    memory: await db.distribution_video_memory.count(),
    themes: await db.distribution_theme_memory.count(),
    results: await db.distribution_contact_result.count(),
    budgets: await db.distribution_exploration_budget.count(),
  });
  try {
    const before = await counts();
    const core = new CommunityCoreRepository();
    const posts = new CommunityPostRepository();
    const q = { sort: "featured" as const, limit: 50, seed: 123 };
    process.env.VIDEO_DISTRIBUTION_FEED_ENABLED = "false";
    const legacy = await core.feed({ q });
    const professional = await db.user.findFirstOrThrow({
      where: { role: "psicologo", active: true, deleted: false },
    });
    const opportunities = await core.feed({
      q: { ...q, sort: "opportunities" },
      auth: professional,
    });
    assert.ok(legacy.data.length > 5, "import real public videos before running this rehearsal");
    process.env.VIDEO_DISTRIBUTION_FEED_ENABLED = "true";
    const current = await core.feed({ q });
    assert.equal(current.count, legacy.count);
    assert.deepEqual(
      new Set(current.data.map((post) => post.id)),
      new Set(legacy.data.map((post) => post.id)),
    );
    assert.deepEqual(
      (await core.feed({ q: { ...q, sort: "opportunities" }, auth: professional })).data.map(
        (post) => post.id,
      ),
      opportunities.data.map((post) => post.id),
    );
    const catalog = new DistributionFeedCandidatesRepository(db);
    const candidates = await catalog.forPosts(current.data.map((post) => post.id));
    const checkedProfessional = candidates[0].professionalId;
    const allowedPosts = new Set(current.data.map((post) => post.id));
    for (const kind of ["original", "response"] as const) {
      const paged = [];
      let afterId: string | undefined;
      do {
        const page = await catalog.page({ professionalId: checkedProfessional, kind, afterId });
        paged.push(...page.candidates.filter((candidate) => allowedPosts.has(candidate.postId)));
        afterId = page.nextAfterId ?? undefined;
      } while (afterId);
      const identity = (candidate: {
        postId: string;
        replyId: string | null;
        mediaId: string | null;
      }) => JSON.stringify([candidate.postId, candidate.replyId, candidate.mediaId]);
      assert.deepEqual(
        new Set(
          candidates
            .filter(
              (candidate) =>
                candidate.professionalId === checkedProfessional && candidate.kind === kind,
            )
            .map(identity),
        ),
        new Set(paged.map(identity)),
      );
    }
    const queue = await new DistributionContactResults(db).queue(
      new Set(candidates.map((candidate) => candidate.professionalId)),
    );
    assert.ok(queue?.professionalIds.length);
    const first = current.data[0];
    const firstProfessional = first.highlighted_professional_reply?.author.id ?? first.author?.id;
    assert.ok(queue.professionalIds.slice(0, 5).includes(firstProfessional ?? ""));
    for (const post of current.data) {
      assert.equal(post.distribution_exposure_id, undefined);
      assert.equal(post.highlighted_professional_reply?.distribution_exposure_id, undefined);
    }
    const page1 = await core.feed({ q: { ...q, limit: 5 } });
    const page2 = await core.feed({ q: { ...q, limit: 5, page: 2 } });
    assert.deepEqual([...page1.data, ...page2.data], current.data.slice(0, 10));
    const theme = current.data[0].community;
    const scoped = await posts.posts({ p: { slug: theme.slug }, q });
    assert.ok(scoped?.data.length);
    assert.ok(scoped.data.every((post) => post.community.id === theme.id));
    const preferred = await core.feed({ q, explicitThemeCommunityIds: [theme.id] });
    assert.equal(preferred.data[0].community.id, theme.id);
    const hidden = await core.feed({ q, guestHiddenProfessionalIds: [firstProfessional!] });
    assert.ok(
      hidden.data.every(
        (post) =>
          post.highlighted_professional_reply?.author.id !== firstProfessional &&
          post.author?.id !== firstProfessional,
      ),
    );
    assert.deepEqual(await counts(), before);
  } finally {
    if (previousFlag === undefined) delete process.env.VIDEO_DISTRIBUTION_FEED_ENABLED;
    else process.env.VIDEO_DISTRIBUTION_FEED_ENABLED = previousFlag;
    await db.$disconnect();
  }
});
