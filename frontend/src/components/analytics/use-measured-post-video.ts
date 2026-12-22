"use client";

import { useMemo } from "react";
import type { PostDetail } from "@/api/generator/types/posts";
import { usePostVideoDelivery } from "./use-post-video-delivery";

export function useMeasuredPostVideo(post: PostDetail | undefined) {
  const exposureId = usePostVideoDelivery({
    professionalId: post?.author.id ?? "",
    postId: post?.id ?? "",
    replyId: null,
    mediaId:
      post?.media_items?.find(
        (item) => item.media_type === "video" && item.media_url === post.media_url,
      )?.id ?? null,
    mediaUrl: post?.media_url,
    active: post?.author.role === "psicologo" && post.media_type === "video",
    existingExposureId: post?.distribution_exposure_id,
  });
  return useMemo(
    () => (post ? { ...post, distribution_exposure_id: exposureId } : undefined),
    [post, exposureId],
  );
}
