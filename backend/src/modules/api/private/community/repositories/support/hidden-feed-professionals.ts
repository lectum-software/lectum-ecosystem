import type { PostResult } from "./community-feed";

export function withoutHiddenFeedProfessionals(
  posts: PostResult[],
  hiddenIds: ReadonlySet<string>,
): PostResult[] {
  if (!hiddenIds.size) return posts;
  return posts
    .filter((post) => !hiddenIds.has(post.author.id))
    .map((post) => ({
      ...post,
      replies: post.replies.filter((reply) => !hiddenIds.has(reply.author.id)),
    }));
}
