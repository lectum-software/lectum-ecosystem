"use client";

import { type ComponentProps, useLayoutEffect, useMemo } from "react";
import { usePostVideoDelivery } from "@/components/analytics/use-post-video-delivery";
import { ContentVideoSlide } from "./content-video-slide";

export function MeasuredContentVideoSlide(props: ComponentProps<typeof ContentVideoSlide>) {
  const { item, active, onInteraction } = props;
  const exposureId = usePostVideoDelivery({
    professionalId: item.author.id,
    postId: item.post_id,
    replyId: item.reply_id,
    mediaId: item.reply_id ? null : item.media_item_id,
    mediaUrl: item.media_url,
    active: active && item.author.role === "psicologo",
    existingExposureId: item.distribution_exposure_id,
  });
  // Keep the queue's passage callback bound to the same receipt as the player.
  useLayoutEffect(() => {
    if (exposureId && exposureId !== item.distribution_exposure_id) {
      onInteraction({ distribution_exposure_id: exposureId });
    }
  }, [exposureId, item.distribution_exposure_id, onInteraction]);
  const measuredItem = useMemo(
    () => (exposureId ? { ...item, distribution_exposure_id: exposureId } : item),
    [item, exposureId],
  );
  return <ContentVideoSlide {...props} item={measuredItem} />;
}
