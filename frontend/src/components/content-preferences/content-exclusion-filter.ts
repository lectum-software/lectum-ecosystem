import type { CommunityPost } from "@/api/generator/types/community";

export type ContentExclusions = {
  professionalIds: readonly string[];
  communityIds: readonly string[];
};
export const EMPTY_CONTENT_EXCLUSIONS: ContentExclusions = {
  professionalIds: [],
  communityIds: [],
};

export function contentExclusionsKey(value: ContentExclusions) {
  return JSON.stringify([
    [...new Set(value.professionalIds)].sort(),
    [...new Set(value.communityIds)].sort(),
  ]);
}

export function contentExclusionFilter(value: ContentExclusions, home: boolean) {
  const professionals = new Set(value.professionalIds);
  const communities = new Set(home ? value.communityIds : []);
  return {
    allowsProfessional(professionalId: string) {
      return !professionals.has(professionalId);
    },
    allows(post: CommunityPost, professionalId?: string) {
      return (
        !communities.has(post.community.id) &&
        !professionals.has(
          professionalId ?? post.highlighted_professional_reply?.author.id ?? "",
        ) &&
        !professionals.has(post.author.id)
      );
    },
    project(post: CommunityPost): CommunityPost {
      const authors = post.other_professional_reply_authors;
      if (!authors?.some((author) => professionals.has(author.id))) return post;
      return {
        ...post,
        other_professional_reply_authors: authors.filter((author) => !professionals.has(author.id)),
      };
    },
  };
}

export function filterContentPosts(
  posts: CommunityPost[],
  value: ContentExclusions,
  home: boolean,
) {
  const filter = contentExclusionFilter(value, home);
  return posts.filter((post) => filter.allows(post)).map((post) => filter.project(post));
}
