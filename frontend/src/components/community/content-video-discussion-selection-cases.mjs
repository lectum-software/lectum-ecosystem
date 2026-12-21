import assert from "node:assert/strict";
import { test } from "node:test";

export function registerDiscussionSelectionCases({ getPage, wait }) {
  test("a pending batch never delays playback inside the original post", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([video("p", "a")]);
      window.source = {
        mode: "discussion",
        selection: "featured",
        authoritative: true,
        pending: true,
        hasNextPage: true,
        entries: [{ postId: "p" }],
      };
      mount({ postId: "p" }, source);
    });
    await wait(() => queue.items.length === 1 && !queue.loading);
    assert.equal(await page.evaluate(() => queue.ended), false);
    assert.equal(await page.evaluate(() => communityCalls.length), 0);
    await page.evaluate(() => {
      setSource({ ...source, pending: false, hasNextPage: false });
    });
    await wait(() => queue.ended);
    assert.deepEqual(await page.evaluate(() => queue.items.map((x) => x.id)), ["a"]);
  });

  test("discussion adapter preserves context, gates and continuation after profile return", async () => {
    const page = getPage();
    const result = await page.evaluate(() => {
      const original = {
        mode: "discussion",
        entries: [{ postId: "p", communitySlug: "origin" }],
        orderToken: "order",
      };
      window.adaptive = { active: false, probing: false, videos: [], revision: 0, hasNext: false };
      const fallback = discussionSource({ postId: "p" }, original) === original;
      window.adaptive = { ...adaptive, probing: true };
      const opening = discussionSource({ postId: "p" }, original);
      const returning = discussionSource({ postId: "q" }, original);
      const args = adaptiveArgs;
      const profile = { mode: "profile", entries: [] };
      const profileUntouched = discussionSource({ postId: "p" }, profile) === profile;
      return {
        fallback,
        opening,
        returning,
        args,
        profileUntouched,
        profileEnabled: adaptiveArgs.enabled,
      };
    });
    assert.equal(result.fallback, true);
    assert.equal(result.opening.mode, "discussion");
    assert.equal(result.opening.orderToken, "order");
    assert.equal(result.returning.mode, "feed");
    assert.equal(result.returning.orderToken, undefined);
    assert.equal(result.returning.pending, true);
    assert.deepEqual(result.returning.entries, []);
    assert.deepEqual(result.args, { enabled: true, slug: "origin" });
    assert.equal(result.profileUntouched, true);
    assert.equal(result.profileEnabled, false);
  });

  test("returning outside the post waits for the batch before resolving the current highlight", async () => {
    const page = getPage();
    await page.evaluate(() => {
      window.source = {
        mode: "feed",
        selection: "featured",
        authoritative: true,
        pending: true,
        hasNextPage: true,
        entries: [],
      };
      responses["q:1"] = response([video("q", "b"), video("q", "other", "reply")]);
      mount({ postId: "q", mediaUrl: "/video/b" }, source);
    });
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => calls.length), 0);
    await page.evaluate(() =>
      setSource({
        ...source,
        pending: false,
        hasNextPage: false,
        entries: [{ postId: "q", mediaUrl: "/video/b" }],
      }),
    );
    await wait(() => queue.ended);
    assert.deepEqual(await page.evaluate(() => queue.items.map((x) => x.id)), ["b"]);
    assert.equal(await page.evaluate(() => communityCalls.length), 0);
  });

  test("post reels finish all initial pages then show only queue highlights", async () => {
    const page = getPage();
    await page.evaluate(() => {
      window.passed = [];
      responses["p:1"] = response([video("p", "a"), video("p", "b", "rb")], 1, 2);
      responses["p:2"] = response([video("p", "c", "rc")], 2, 2);
      responses["q:1"] = response([video("q", "q-other"), video("q", "d", "rd")]);
      responses["r:1"] = response([video("r", "e"), video("r", "r-other", "other")]);
      mount(
        { postId: "p", videoId: "b" },
        {
          mode: "discussion",
          selection: "featured",
          authoritative: true,
          hasNextPage: false,
          entries: [
            { postId: "p", videoId: "b" },
            {
              postId: "p",
              replyId: "rc",
              mediaUrl: "/video/c",
              distributionExposureId: "duplicate-p",
            },
            {
              postId: "q",
              replyId: "rd",
              mediaUrl: "/video/d",
              distributionExposureId: "exposure-d",
            },
            { postId: "r", mediaUrl: "/video/e", distributionExposureId: "exposure-e" },
          ],
          onVideoPassed: (id) => {
            if (id) passed.push(id);
          },
        },
      );
    });
    await wait(() => queue.items.length === 2);
    assert.deepEqual(await page.evaluate(() => queue.items.map((x) => x.id)), ["b", "a"]);
    await page.evaluate(() => action("next"));
    await wait(() => queue.items.length === 3);
    assert.deepEqual(await page.evaluate(() => calls.map((x) => x.id)), ["p", "p"]);
    await page.evaluate(() => action("next"));
    await wait(() => queue.items.length === 4);
    await page.evaluate(() => action("next"));
    await wait(() => queue.items.length === 5);
    await page.evaluate(() => action("next"));
    await wait(() => queue.ended);
    assert.deepEqual(await page.evaluate(() => queue.items.map((x) => x.id)), [
      "b",
      "a",
      "c",
      "d",
      "e",
    ]);
    assert.equal(await page.evaluate(() => queue.items[3].distribution_exposure_id), "exposure-d");
    assert.equal(await page.evaluate(() => communityCalls.length), 0);
    assert.ok(await page.evaluate(() => passed.includes("duplicate-p")));
    assert.ok(await page.evaluate(() => passed.includes("exposure-d")));
  });

  test("post continuation waits for the adaptive source and never leaks into legacy discovery", async () => {
    const page = getPage();
    await page.evaluate(() => {
      window.more = 0;
      window.source = {
        mode: "discussion",
        selection: "featured",
        authoritative: true,
        revision: 0,
        entries: [{ postId: "p" }],
        hasNextPage: true,
        onLoadMore: async () => {
          more++;
          return { pending: true };
        },
      };
      responses["p:1"] = response([video("p", "a")]);
      responses["q:1"] = response([video("q", "b"), video("q", "other", "reply")]);
      mount({ postId: "p" }, source);
    });
    await wait(() => more === 1);
    assert.equal(await page.evaluate(() => communityCalls.length), 0);
    assert.equal(await page.evaluate(() => queue.ended), false);
    await page.evaluate(() =>
      setSource({
        ...source,
        revision: 1,
        hasNextPage: false,
        entries: [{ postId: "p" }, { postId: "q", mediaUrl: "/video/b" }],
      }),
    );
    await wait(() => queue.items.length === 2);
    await page.evaluate(() => action("next"));
    await wait(() => queue.ended);
    assert.deepEqual(await page.evaluate(() => queue.items.map((x) => x.id)), ["a", "b"]);
    assert.equal(await page.evaluate(() => communityCalls.length), 0);
  });

  test("resume removes an external highlight without deleting the original discussion", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([video("p", "a")]);
      responses["q:1"] = response([video("q", "b")]);
      responses["r:1"] = response([video("r", "c")]);
      window.source = {
        mode: "discussion",
        selection: "featured",
        authoritative: true,
        hasNextPage: false,
        entries: [
          { postId: "p" },
          { postId: "q", mediaUrl: "/video/b" },
          { postId: "r", mediaUrl: "/video/c" },
        ],
      };
      mount({ postId: "p" }, source);
    });
    await wait(() => queue.items.length === 2);
    await page.evaluate(() => action("next"));
    await wait(() => queue.items.length === 3);
    await page.evaluate(() =>
      setSource({
        ...source,
        revision: 1,
        entries: source.entries.filter((x) => x.postId !== "q"),
      }),
    );
    await wait(() => queue.items.length === 2);
    assert.deepEqual(await page.evaluate(() => queue.items.map((x) => x.id)), ["a", "c"]);
    assert.equal(await page.evaluate(() => communityCalls.length), 0);
  });

  test("a previously watched highlight closes neutrally so the batch can advance", async () => {
    const page = getPage();
    await page.evaluate(() => {
      window.passed = [];
      responses["p:1"] = response([video("p", "a")]);
      responses["q:1"] = response([video("q", "b")]);
      mount(
        { postId: "p" },
        {
          mode: "discussion",
          selection: "featured",
          authoritative: true,
          hasNextPage: false,
          entries: [
            { postId: "p" },
            { postId: "q", mediaUrl: "/video/b", distributionExposureId: "seen-b" },
          ],
          onVideoPassed: (id) => passed.push(id),
        },
        [key(video("q", "b"))],
      );
    });
    await wait(() => queue.ended);
    assert.deepEqual(await page.evaluate(() => queue.items.map((x) => x.id)), ["a"]);
    assert.ok(await page.evaluate(() => passed.includes("seen-b")));
  });
}
