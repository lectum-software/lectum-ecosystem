"use client";

import { useEffect } from "react";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";

export function usePendingPostSave(
  postId: string,
  saved: boolean,
  onSave: () => void,
  replyId?: string,
) {
  const conversion = useProgressiveConversion();
  useEffect(() => {
    if (!conversion.isAuthenticated || saved) return;
    const intent = conversion.consumePendingIntent(
      (candidate) =>
        candidate.type === (replyId ? "save_reply" : "save_post") &&
        String(candidate.payload?.postId ?? "") === postId &&
        (!replyId || String(candidate.payload?.replyId ?? "") === replyId),
    );
    if (intent) window.setTimeout(onSave, 0);
  }, [conversion, postId, replyId, saved, onSave]);
}
