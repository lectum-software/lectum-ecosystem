import type { CommunityPost } from "@/api/generator/types/community";
import type { FeedDeliveryVideo } from "@/api/req/community/feed-delivery-session";
import type { FeedPresentationDelivery } from "@/api/req/community/feed-flow-contract";

export type FeedContentRow = {
  key: string;
  exposureId?: string;
  post: CommunityPost | null;
  presentation: FeedPresentationDelivery | null;
};

export function feedContentRows(
  posts: readonly CommunityPost[],
  deliveries?: readonly FeedDeliveryVideo[],
): FeedContentRow[] {
  if (!deliveries) return posts.map((post) => ({ key: post.id, post, presentation: null }));
  return deliveries.map((delivery) => ({
    key: delivery.exposureId,
    exposureId: delivery.exposureId,
    post: delivery.kind === "presentation" ? null : delivery.post,
    presentation: delivery.kind === "presentation" ? delivery : null,
  }));
}
