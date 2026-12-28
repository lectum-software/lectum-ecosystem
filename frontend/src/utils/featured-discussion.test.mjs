import assert from "node:assert/strict";
import test from "node:test";
import "../../scripts/register-source-modules.mjs";
const { featuredDiscussionHref } = await import("./featured-discussion.ts");

test("video origin is carried separately from ordinary focused notification links", () => {
  const result = featuredDiscussionHref("/comunidades/a/publicacao/p?x=1", {
    id: "reply-1",
    media_type: "video",
    media_url: "/video",
  });
  assert.equal(
    result,
    "/comunidades/a/publicacao/p?x=1&featuredReplyId=reply-1&focusReplyId=reply-1#reply-reply-1",
  );
});
test("text, missing video and invalid IDs retain normal discussion navigation", () => {
  for (const reply of [
    { id: "a", media_type: "text", media_url: null },
    { id: "a", media_type: "video", media_url: null },
    { id: "../bad", media_type: "video", media_url: "/video" },
  ])
    assert.equal(featuredDiscussionHref("/post", reply), "/post");
});
