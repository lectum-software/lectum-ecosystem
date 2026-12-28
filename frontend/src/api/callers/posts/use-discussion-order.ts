import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import * as api from "@/api/req/posts";

export function useDiscussionOrder(
  postId: string,
  featuredReplyId: string | undefined,
  enabled: boolean,
) {
  const [visit] = useState(() => crypto.randomUUID());
  const tokens = useRef(new Map<string, string>());
  const scope = JSON.stringify([postId, featuredReplyId]);
  return useQuery({
    queryKey: ["posts", postId, "replies-order", visit, featuredReplyId],
    queryFn: async () => {
      const result = await api.getPostReplies(postId, {
        order: "queue",
        orderToken: tokens.current.get(scope),
        featuredReplyId,
        page: 1,
        limit: 20,
      });
      if (result.order_token) tokens.current.set(scope, result.order_token);
      return result;
    },
    enabled: Boolean(postId) && enabled,
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
