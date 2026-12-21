import { sendFeedFlowRequest } from "@/api/req/community/feed-flow-transport";
import { VISITOR_ID_KEY } from "@/components/analytics/storage";
import { getToken } from "@/hooks/cookies/token";
import { store } from "@/store";
import { ANALYTICS_SESSION_ID_KEY } from "@/utils/analytics-session";
import { getBrowserStorage, readStorageItem } from "@/utils/browser-storage";
import { learningOwner, publishLearningReset } from "./learning-generation";
import { createLearningResetClient, type LearningResetIdentity } from "./reset-learning-client";

export function learningResetIdentity(): LearningResetIdentity | null {
  const token = getToken();
  if (token) {
    const id = store.getState().user?.id;
    return id ? { token, owner: learningOwner(id), body: {} } : null;
  }
  const visitor = readStorageItem(getBrowserStorage("localStorage"), VISITOR_ID_KEY);
  const session = readStorageItem(getBrowserStorage("sessionStorage"), ANALYTICS_SESSION_ID_KEY);
  if (
    !visitor ||
    !session ||
    ![visitor, session].every((id) => /^[a-zA-Z0-9._:-]{8,128}$/.test(id))
  )
    return null;
  return {
    token: null,
    owner: learningOwner(null),
    body: { visitor_id: visitor, session_id: session },
  };
}

export const resetPersonalLearning = createLearningResetClient({
  identity: learningResetIdentity,
  send: (body, signal, assertCurrent) =>
    sendFeedFlowRequest(
      "/api/public/analytics/distribution-exposure/reset-learning",
      body,
      signal,
      assertCurrent,
    ),
  confirmed: publishLearningReset,
});
