import prisma from "@/infra/database/prisma";
import { DistributionContactResults } from "@/modules/video-distribution/contact-results-repository";
import { orderContextualFeed } from "@/modules/video-distribution/contextual-feed-policy";
import { feedCandidateKey } from "@/modules/video-distribution/feed-batch-service";
import { DistributionFeedCandidatesRepository } from "@/modules/video-distribution/feed-candidates-repository";
import { DistributionFeedConversionRanking } from "@/modules/video-distribution/feed-conversion-ranking";
import { FEED_STATE_RETENTION_MS } from "@/modules/video-distribution/feed-state-repository";
import { DistributionPerformanceEvidence } from "@/modules/video-distribution/performance-evidence-repository";
import { type PostResult, postSelect } from "./community-feed";

// No visitor identity or behavioral stores are accepted by this read-only path.
export async function orderContextualPosts(
  posts: PostResult[],
  input: {
    enabled: boolean;
    communitySlug?: string | null;
    hiddenProfessionalIds: ReadonlySet<string>;
    preferredCommunityIds?: readonly string[];
  },
): Promise<PostResult[]> {
  if (!input.enabled || process.env.VIDEO_DISTRIBUTION_FEED_ENABLED !== "true" || !posts.length)
    return posts;
  const catalog = new DistributionFeedCandidatesRepository(prisma);
  const candidates = (await catalog.forPosts(posts.map((post) => post.id))).filter(
    (candidate) => !input.hiddenProfessionalIds.has(candidate.professionalId),
  );
  if (!candidates.length) return posts;
  const queue = await new DistributionContactResults(prisma).queue(
    new Set(candidates.map((candidate) => candidate.professionalId)),
  );
  if (!queue) return posts;
  const until = new Date();
  const ranker = new DistributionFeedConversionRanking(new DistributionPerformanceEvidence(prisma));
  const keys = await ranker.rank(
    candidates.map((candidate) => ({
      ...candidate,
      key: feedCandidateKey(candidate),
    })),
    {
      surface: input.communitySlug ? "community" : "home",
      from: new Date(until.getTime() - FEED_STATE_RETENTION_MS),
      until,
    },
  );
  const byKey = new Map(candidates.map((candidate) => [feedCandidateKey(candidate), candidate]));
  const preferredIds = new Set(input.preferredCommunityIds ?? []);
  const preferredSlugs = [
    ...new Set(
      posts
        .filter((post) => preferredIds.has(post.community.id))
        .map((post) => post.community.slug),
    ),
  ];
  const selected = orderContextualFeed(
    keys.map((key) => byKey.get(key)!),
    queue.professionalIds,
    new Set(
      queue.professionalIds.filter((id) => queue.results.get(id)?.hasInitialPriority ?? true),
    ),
    preferredSlugs,
  );
  const replyIds = selected.flatMap((candidate) => (candidate.replyId ? [candidate.replyId] : []));
  const replies = await prisma.post_reply.findMany({
    where: { id: { in: replyIds }, deleted: false, author: postSelect.replies.where.author },
    select: postSelect.replies.select,
  });
  const repliesById = new Map(replies.map((reply) => [reply.id, reply]));
  const postsById = new Map(posts.map((post) => [post.id, post]));
  const ordered: PostResult[] = [];
  for (const candidate of selected) {
    const source = postsById.get(candidate.postId)!;
    if (candidate.replyId) {
      const reply = repliesById.get(candidate.replyId);
      if (!reply || reply.media_url !== candidate.mediaUrl) continue;
      ordered.push({
        ...source,
        replies: [reply],
        media_items: source.media_items.filter((item) => item.media_type !== "video"),
        ...(source.media_type === "video"
          ? { media_type: null, media_url: null, thumbnail_url: null }
          : {}),
      });
    } else {
      const media = candidate.mediaId
        ? source.media_items.find((item) => item.id === candidate.mediaId)
        : source;
      if (!media || media.media_url !== candidate.mediaUrl) continue;
      ordered.push({
        ...source,
        replies: [],
        media_url: media.media_url,
        media_type: "video",
        thumbnail_url: media.thumbnail_url,
        media_items: candidate.mediaId
          ? source.media_items.filter((item) => item.id === candidate.mediaId)
          : [],
      });
    }
  }
  const orderedIds = new Set(ordered.map((post) => post.id));
  return [...ordered, ...posts.filter((post) => !orderedIds.has(post.id))];
}
