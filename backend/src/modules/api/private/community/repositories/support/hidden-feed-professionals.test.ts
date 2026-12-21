import assert from "node:assert/strict";
import test from "node:test";
import type { PostResult } from "./community-feed";
import { withoutHiddenFeedProfessionals } from "./hidden-feed-professionals";

const post = (id: string, authorId: string, replies: string[] = []) =>
  ({
    id,
    author: { id: authorId },
    replies: replies.map((id) => ({ id, author: { id } })),
  }) as PostResult;

test("hidden original authors are removed before counting and paginating", () => {
  const posts = [post("a", "hidden"), post("b", "visible"), post("c", "hidden")];
  const result = withoutHiddenFeedProfessionals(posts, new Set(["hidden"]));
  assert.deepEqual(
    result.map((item) => item.id),
    ["b"],
  );
  assert.equal(result.length, 1);
  assert.equal(posts.length, 3);
});

test("patient context retains other respondents without mutating shared catalog", () => {
  const posts = [post("question", "patient", ["hidden", "other", "hidden"])];
  const result = withoutHiddenFeedProfessionals(posts, new Set(["hidden"]));
  assert.deepEqual(
    result[0].replies.map((reply) => reply.author.id),
    ["other"],
  );
  assert.equal(result[0].id, "question");
  assert.equal(posts[0].replies.length, 3);
  assert.equal(withoutHiddenFeedProfessionals(posts, new Set()), posts);
});

test("a question with only hidden respondents has no eligible highlight", () => {
  const result = withoutHiddenFeedProfessionals(
    [post("question", "patient", ["hidden"])],
    new Set(["hidden"]),
  );
  assert.deepEqual(result[0].replies, []);
});
