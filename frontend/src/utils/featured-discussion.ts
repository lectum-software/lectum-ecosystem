import { normalizePublicCommunityFocusReplyId } from "./public-routes";

export function featuredDiscussionHref(
  href: string,
  reply: { id: string; media_type: string | null; media_url: string | null },
) {
  const id = normalizePublicCommunityFocusReplyId(reply.id);
  if (!id || reply.media_type !== "video" || !reply.media_url) return href;
  const url = new URL(href, "https://lectum.local");
  url.searchParams.set("featuredReplyId", id);
  url.searchParams.set("focusReplyId", id);
  url.hash = `reply-${id}`;
  return `${url.pathname}${url.search}${url.hash}`;
}
