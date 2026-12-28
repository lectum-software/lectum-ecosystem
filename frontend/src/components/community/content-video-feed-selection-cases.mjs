import assert from "node:assert/strict";
import { test } from "node:test";

export function registerFeedSelectionCases({ getPage, wait }) {
  test("presentation uses authoritative identity and preserves surrounding post order", async () => {
    const page = getPage();
    await page.evaluate(() => {
      const entry = {
        postId: null,
        mediaUrl: "/video/intro",
        distributionExposureId: "intro-exposure",
        presentation: {
          profileId: "profile-a",
          mediaUrl: "/video/intro",
          bio: "Real bio",
          author: { id: "a" },
        },
      };
      responses["q:1"] = response([video("q", "b")]);
      window.adaptiveSource = {
        mode: "feed",
        selection: "featured",
        authoritative: true,
        hasNextPage: false,
        entries: [entry, { postId: "q", mediaUrl: "/video/b" }],
      };
      mount(
        { ...entry, presentation: { ...entry.presentation, bio: "Stale history" } },
        window.adaptiveSource,
      );
    });
    await wait(() => queue.items.length === 2);
    assert.deepEqual(await page.evaluate(() => queue.items.map((item) => item.post_id)), [
      null,
      "q",
    ]);
    assert.equal(await page.evaluate(() => queue.items[0].content), "Real bio");
    assert.equal(await page.evaluate(() => calls.some((call) => call.postId === null)), false);
    await page.evaluate(() =>
      setSource({
        ...window.adaptiveSource,
        revision: 1,
        entries: [window.adaptiveSource.entries[1]],
      }),
    );
    await wait(() => queue.items.length === 1);
    assert.equal(await page.evaluate(() => queue.items[0].id), "b");
  });

  test("presentation absent from current source cannot be revived by history", async () => {
    const page = getPage();
    await page.evaluate(() => {
      mount(
        {
          postId: null,
          mediaUrl: "/video/removed",
          distributionExposureId: "old",
          presentation: {
            profileId: "removed",
            mediaUrl: "/video/removed",
            bio: "",
            author: { id: "a" },
          },
        },
        {
          mode: "feed",
          selection: "featured",
          authoritative: true,
          hasNextPage: false,
          entries: [],
        },
      );
    });
    await wait(() => queue.ended);
    assert.deepEqual(await page.evaluate(() => queue.items), []);
    assert.deepEqual(await page.evaluate(() => calls), []);
  });
  test("opening a later adaptive highlight neutrally passes earlier entries, not the selected video", async () => {
    const page = getPage();
    await page.evaluate(() => {
      window.passed = [];
      responses["q:1"] = response([video("q", "b")]);
      const entries = [
        { postId: "p", mediaUrl: "/video/a", distributionExposureId: "ea" },
        { postId: "q", mediaUrl: "/video/b", distributionExposureId: "eb" },
      ];
      mount(entries[1], {
        mode: "feed",
        selection: "featured",
        authoritative: true,
        entries,
        onVideoPassed: (id) => window.passed.push(id),
      });
    });
    await wait(() => queue.items.length === 1);
    assert.deepEqual(await page.evaluate(() => window.passed), ["ea"]);
    await page.evaluate(() => action("next"));
    assert.deepEqual(await page.evaluate(() => window.passed), ["ea", "eb"]);
  });
  test("authoritative adaptive source never falls through to unrelated legacy communities", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([video("p", "a")]);
      mount(
        { postId: "p", mediaUrl: "/video/a" },
        {
          mode: "feed",
          selection: "featured",
          authoritative: true,
          hasNextPage: false,
          entries: [{ postId: "p", mediaUrl: "/video/a", distributionExposureId: "exposure-a" }],
        },
      );
    });
    await wait(() => queue.ended);
    assert.deepEqual(await page.evaluate(() => communityCalls), []);
    assert.deepEqual(await page.evaluate(() => queue.items.map((item) => item.id)), ["a"]);
  });
  test("adaptive reels remove contacted content after resume while retaining other loaded professionals", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([video("p", "a")]);
      responses["q:1"] = response([video("q", "b")]);
      window.adaptiveSource = {
        mode: "feed",
        selection: "featured",
        authoritative: true,
        hasNextPage: false,
        entries: [
          { postId: "p", mediaUrl: "/video/a" },
          { postId: "q", mediaUrl: "/video/b" },
        ],
      };
      mount({ postId: "p", mediaUrl: "/video/a" }, window.adaptiveSource);
    });
    await wait(() => queue.items.length === 2);
    await page.evaluate(() =>
      setSource({
        ...window.adaptiveSource,
        revision: 1,
        entries: [window.adaptiveSource.entries[1]],
      }),
    );
    await wait(() => queue.items.length === 1);
    assert.deepEqual(await page.evaluate(() => queue.items.map((item) => item.id)), ["b"]);
    assert.equal(await page.evaluate(() => queue.index), 0);
  });
  test("featured continuation into another community keeps only its displayed highlight", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([{ ...video("p", "a"), community: { slug: "origin" } }]);
      responses["q:1"] = response([video("q", "other", "r0"), video("q", "chosen", "r1")]);
      communityResponses["catalog:1"] = { data: [{ id: "next", slug: "next" }], page: 1, pages: 1 };
      communityResponses["next:1"] = {
        data: [
          {
            id: "q",
            author: { role: "paciente" },
            community: { slug: "next" },
            highlighted_professional_reply: {
              id: "r1",
              media_type: "video",
              media_url: "/video/chosen",
            },
          },
        ],
        page: 1,
        pages: 1,
      };
      mount(
        { postId: "p", mediaUrl: "/video/a" },
        {
          mode: "feed",
          selection: "featured",
          entries: [{ postId: "p", mediaUrl: "/video/a" }],
        },
      );
    });
    await wait(() => queue.items.length === 2);
    assert.deepEqual(await page.evaluate(() => queue.items.map((item) => item.id)), [
      "a",
      "chosen",
    ]);
  });

  test("featured feed skips a later inaccessible post but does not swallow network failures", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([video("p", "a")]);
      responses["r:1"] = response([video("r", "c")]);
      const original = requestVideos;
      window.failNext = true;
      window.requestVideos = async (id, query) => {
        if (id === "q") throw { response: { status: 404 } };
        if (id === "r" && window.failNext) throw { response: { status: 503 } };
        return original(id, query);
      };
      mount(
        { postId: "p", mediaUrl: "/video/a" },
        {
          mode: "feed",
          selection: "featured",
          entries: [
            { postId: "p", mediaUrl: "/video/a" },
            { postId: "q", replyId: "removed" },
            { postId: "r", mediaUrl: "/video/c" },
          ],
        },
      );
    });
    await wait(() => queue.error);
    assert.deepEqual(await page.evaluate(() => queue.items.map((item) => item.id)), ["a"]);
    await page.evaluate(() => {
      window.failNext = false;
      action("retry");
    });
    await wait(() => queue.items.length === 2 && !queue.error);
    assert.deepEqual(await page.evaluate(() => queue.items.map((item) => item.id)), ["a", "c"]);
  });

  test("feed entries contain only the media rendered on each card", async () => {
    const page = getPage();
    const entries = await page.evaluate(() => {
      const post = (id, role = "paciente") => ({
        id,
        author: { role },
        community: { slug: "tema" },
        media_type: "video",
        media_url: "/original",
        media_items: [],
        highlighted_professional_reply: { id: "r", media_type: "video", media_url: "/reply" },
      });
      return feedEntries([
        {
          ...post("p"),
          distribution_exposure_id: "wrong-original",
          highlighted_professional_reply: {
            ...post("p").highlighted_professional_reply,
            distribution_exposure_id: "reply-exposure",
          },
        },
        { ...post("q", "psicologo"), distribution_exposure_id: "original-exposure" },
        { ...post("image", "psicologo"), media_items: [{ media_type: "image" }] },
        { ...post("no-reply"), highlighted_professional_reply: null },
      ]);
    });
    assert.deepEqual(entries, [
      {
        postId: "p",
        communitySlug: "tema",
        replyId: "r",
        mediaUrl: "/reply",
        distributionExposureId: "reply-exposure",
      },
      {
        postId: "q",
        communitySlug: "tema",
        replyId: null,
        mediaUrl: "/original",
        distributionExposureId: "original-exposure",
      },
    ]);
  });

  test("featured feed selects one video per entry and allows a different reply from the same post", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([video("p", "a", "r1"), video("p", "b", "r2")], 1, 3);
      responses["q:1"] = response([video("q", "c"), video("q", "extra", "unselected")]);
      mount(
        { postId: "p", replyId: "r1", mediaUrl: "/video/a" },
        {
          mode: "feed",
          selection: "featured",
          entries: [
            {
              postId: "p",
              replyId: "r1",
              mediaUrl: "/video/a",
              distributionExposureId: "exposure-a",
            },
            {
              postId: "q",
              replyId: null,
              mediaUrl: "/video/c",
              distributionExposureId: "exposure-c",
            },
            { postId: "p", replyId: "r2", mediaUrl: "/video/b" },
          ],
        },
      );
    });
    await wait(() => queue.items.length === 2);
    assert.deepEqual(
      await page.evaluate(() => queue.items.map((item) => item.distribution_exposure_id)),
      ["exposure-a", "exposure-c"],
    );
    await page.evaluate(() => action("next"));
    await wait(() => queue.items.length === 3);
    await page.evaluate(() => action("next"));
    await wait(() => queue.ended);
    assert.deepEqual(await page.evaluate(() => queue.items.map((item) => item.id)), [
      "a",
      "c",
      "b",
    ]);
    assert.deepEqual(
      await page.evaluate(() => calls.map((call) => [call.id, call.focusReplyId, call.cursor])),
      [
        ["p", "r1", undefined],
        ["q", undefined, undefined],
        ["p", "r2", undefined],
      ],
    );
  });

  test("a later removed highlight is skipped without substituting another professional", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([video("p", "a")]);
      responses["q:1"] = response([video("q", "wrong", "another")]);
      responses["r:1"] = response([video("r", "c")]);
      mount(
        { postId: "p", mediaUrl: "/video/a" },
        {
          mode: "feed",
          selection: "featured",
          entries: [
            { postId: "p", mediaUrl: "/video/a" },
            { postId: "q", replyId: "removed" },
            { postId: "r", mediaUrl: "/video/c" },
          ],
        },
      );
    });
    await wait(() => queue.items.length === 2);
    assert.deepEqual(await page.evaluate(() => queue.items.map((item) => item.id)), ["a", "c"]);
    assert.equal(await page.evaluate(() => queue.error), false);
  });

  test("a missing clicked highlight reports unavailability rather than silently opening another", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([video("p", "wrong", "another")]);
      mount(
        { postId: "p", replyId: "removed" },
        {
          mode: "feed",
          selection: "featured",
          entries: [{ postId: "p", replyId: "removed" }],
        },
      );
    });
    await wait(() => queue.error);
    assert.equal(await page.evaluate(() => queue.items.length), 0);
  });

  test("feed pagination advances through a page without video entries", async () => {
    const page = getPage();
    await page.evaluate(() => {
      responses["p:1"] = response([video("p", "a")]);
      responses["q:1"] = response([video("q", "b")]);
      let revision = 1;
      const entries = [{ postId: "p", mediaUrl: "/video/a" }];
      const onLoadMore = async () => {
        revision += 1;
        setSource({
          mode: "feed",
          selection: "featured",
          revision,
          hasNextPage: revision < 3,
          entries: revision < 3 ? entries : [...entries, { postId: "q", mediaUrl: "/video/b" }],
          onLoadMore,
        });
      };
      mount(entries[0], {
        mode: "feed",
        selection: "featured",
        revision,
        hasNextPage: true,
        entries,
        onLoadMore,
      });
    });
    await wait(() => queue.items.length === 2);
    assert.deepEqual(await page.evaluate(() => queue.items.map((item) => item.id)), ["a", "b"]);
    assert.equal(await page.evaluate(() => queue.error), false);
  });
}
