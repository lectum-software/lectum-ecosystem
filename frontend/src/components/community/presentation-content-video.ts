import type { PostContentVideo } from "@/api/generator/types/posts";
import type { FeedPresentationDelivery } from "@/api/req/community/feed-flow-contract";
import type { ContentVideoSourceEntry } from "./content-video-context";

export type PresentationVideoSourceEntry = {
  postId: null;
  replyId?: null;
  communitySlug?: undefined;
  videoId?: string;
  mediaUrl: string;
  distributionExposureId: string;
  presentation: FeedPresentationDelivery["presentation"];
};

export type PresentationContentVideo = {
  id: string;
  post_id: null;
  reply_id: null;
  media_item_id: null;
  profile_id: string;
  media_url: string;
  thumbnail_url: null;
  content: string;
  title: null;
  author: FeedPresentationDelivery["presentation"]["author"];
  distribution_exposure_id: string;
};
export type ContentVideoItem = PostContentVideo | PresentationContentVideo;

export function contentVideoItemEntry(
  item: ContentVideoItem,
): ContentVideoSourceEntry & { videoId: string } {
  if (item.post_id !== null)
    return {
      postId: item.post_id,
      replyId: item.reply_id,
      communitySlug: item.community.slug,
      videoId: item.id,
      mediaUrl: item.media_url,
      distributionExposureId: item.distribution_exposure_id ?? undefined,
    };
  return {
    postId: null,
    replyId: null,
    videoId: item.id,
    mediaUrl: item.media_url,
    distributionExposureId: item.distribution_exposure_id,
    presentation: {
      profileId: item.profile_id,
      mediaUrl: item.media_url,
      bio: item.content,
      author: item.author,
    },
  };
}

export function presentationSourceEntry(
  delivery: FeedPresentationDelivery,
): PresentationVideoSourceEntry {
  return {
    postId: null,
    replyId: null,
    mediaUrl: delivery.presentation.mediaUrl,
    distributionExposureId: delivery.exposureId,
    presentation: delivery.presentation,
  };
}

export function presentationContentVideo(
  entry: PresentationVideoSourceEntry,
): PresentationContentVideo {
  return {
    id: JSON.stringify(["presentation", entry.presentation.profileId, entry.mediaUrl]),
    post_id: null,
    reply_id: null,
    media_item_id: null,
    profile_id: entry.presentation.profileId,
    media_url: entry.mediaUrl,
    thumbnail_url: null,
    title: null,
    content: entry.presentation.bio,
    author: entry.presentation.author,
    distribution_exposure_id: entry.distributionExposureId,
  };
}
