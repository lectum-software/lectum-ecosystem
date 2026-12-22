import type { CommunityPost } from "@/api/generator/types/community";
import type { PostContentVideo } from "@/api/generator/types/posts";
import type { FeedDeliveryVideo } from "@/api/req/community/feed-delivery-session";
import type { ContentVideoSourceEntry, PostContentVideoSourceEntry } from "./content-video-context";
import { presentationSourceEntry } from "./presentation-content-video";

// Match the media actually rendered by the feed card, not every reply in its post.
export function feedVideoEntries(posts: readonly CommunityPost[]): PostContentVideoSourceEntry[] {
  return posts.flatMap<PostContentVideoSourceEntry>((post) => {
    const base = { postId: post.id, communitySlug: post.community.slug };
    if (
      post.author.role === "paciente" ||
      post.highlighted_professional_reply?.distribution_exposure_id
    ) {
      const reply = post.highlighted_professional_reply;
      return reply?.media_type === "video" && reply.media_url
        ? [
            {
              ...base,
              replyId: reply.id,
              mediaUrl: reply.media_url,
              ...(reply.distribution_exposure_id
                ? { distributionExposureId: reply.distribution_exposure_id }
                : {}),
            },
          ]
        : [];
    }
    // Image carousels take precedence over legacy post media in PostMedia.
    if (post.media_items?.some((media) => media.media_type === "image")) return [];
    return post.media_type === "video" && post.media_url
      ? [
          {
            ...base,
            replyId: null,
            mediaUrl: post.media_url,
            ...(post.distribution_exposure_id
              ? { distributionExposureId: post.distribution_exposure_id }
              : {}),
          },
        ]
      : [];
  });
}

export function feedVideoEntryKey(entry: ContentVideoSourceEntry) {
  if (entry.postId === null)
    return JSON.stringify(["presentation", entry.presentation.profileId, entry.mediaUrl]);
  return JSON.stringify([
    entry.postId,
    entry.replyId ? "reply" : "post",
    entry.replyId ?? entry.mediaUrl ?? entry.videoId ?? null,
  ]);
}

export function matchesFeedVideoEntry(a: ContentVideoSourceEntry, b: ContentVideoSourceEntry) {
  if (a.postId === null || b.postId === null)
    return (
      a.postId === null &&
      b.postId === null &&
      a.presentation.profileId === b.presentation.profileId &&
      a.mediaUrl === b.mediaUrl
    );
  if (a.postId !== b.postId || (a.replyId ?? null) !== (b.replyId ?? null)) return false;
  if (a.videoId && b.videoId) return a.videoId === b.videoId;
  if (a.mediaUrl && b.mediaUrl) return a.mediaUrl === b.mediaUrl;
  return true;
}

export function selectFeedVideo(items: PostContentVideo[], entry: ContentVideoSourceEntry) {
  if (entry.postId === null) return [];
  return items
    .filter((item) => {
      if (entry.videoId) return item.id === entry.videoId;
      if (entry.replyId) return item.reply_id === entry.replyId;
      return !item.reply_id && Boolean(entry.mediaUrl) && item.media_url === entry.mediaUrl;
    })
    .slice(0, 1)
    .map((item) =>
      entry.distributionExposureId && entry.mediaUrl === item.media_url
        ? { ...item, distribution_exposure_id: entry.distributionExposureId }
        : item,
    );
}

export function feedDeliveryEntries(
  videos: readonly FeedDeliveryVideo[],
): ContentVideoSourceEntry[] {
  return videos.flatMap<ContentVideoSourceEntry>((video) =>
    video.kind === "presentation"
      ? [presentationSourceEntry(video)]
      : feedVideoEntries([video.post]),
  );
}
