import type { FeedFlowResponse } from "./feed-flow-contract";
import type { createFeedFlowController } from "./feed-flow-controller";

type Controller = ReturnType<typeof createFeedFlowController>;
type Delivery = Extract<FeedFlowResponse, { videos: unknown }>;
export type FeedDeliveryVideo = Delivery["videos"][number];
export type FeedDeliverySnapshot = {
  status: "loading" | "active" | "fallback";
  videos: FeedDeliveryVideo[];
  revision: number;
  loadingMore: boolean;
  hasNext: boolean;
  error: boolean;
};

// Rendering history only: ranking and continuation decisions stay on the server.
export function createFeedDeliverySession(
  controller: Controller,
  observed: (id: string) => boolean,
) {
  let state: FeedDeliverySnapshot = {
    status: "loading",
    videos: [],
    revision: 0,
    loadingMore: false,
    hasNext: true,
    error: false,
  };
  let current: FeedDeliveryVideo[] = [];
  let busy = false;
  let disposed = false;
  let requested = false;
  let resumeRequested = false;
  let observationPending = false;
  let sessionReadyPending = false;
  const listeners = new Set<() => void>();
  function update(next: Partial<FeedDeliverySnapshot>) {
    if (disposed) return;
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  }
  function reconcile(delivery: Delivery, append: boolean) {
    const remaining = new Set(delivery.videos.map((video) => video.exposureId));
    const removed = new Set(
      current
        .filter((video) => !remaining.has(video.exposureId))
        .map((video) => video.professionalId),
    );
    const history = append
      ? state.videos
      : state.videos.filter((video) => !removed.has(video.professionalId));
    const replaced = new Set(delivery.videos.map((video) => video.exposureId));
    current = delivery.videos;
    update({
      status: "active",
      videos: [...history.filter((video) => !replaced.has(video.exposureId)), ...delivery.videos],
      revision: state.revision + 1,
      error: false,
    });
  }
  async function run(action: "start" | "resume" | "advance") {
    if (disposed) return { pending: true };
    if (action === "advance") requested = true;
    if (busy) {
      if (action === "resume") resumeRequested = true;
      if (action === "advance") observationPending = true;
      return { pending: true };
    }
    if (action === "advance") {
      if (current.some((video) => !observed(video.exposureId))) return { pending: true };
    }
    busy = true;
    if (action === "advance") update({ loadingMore: true });
    try {
      const response = await controller[action]();
      if (disposed) return { pending: true };
      if (action === "advance") {
        const resumed = controller.getResumedSnapshot();
        if (resumed) reconcile(resumed, false);
      }
      if (response.status === "ready" || response.status === "exhausted") {
        reconcile(response, action === "advance");
        if (action === "advance") {
          requested = false;
          update({ hasNext: response.status !== "exhausted" });
        }
      } else if (action === "start") {
        update({ status: "fallback", hasNext: false });
      } else {
        // Resume inside advance may already have removed a contacted professional.
        const latest = controller.getSnapshot();
        if (latest) reconcile(latest, false);
        update({ error: response.status !== "pending" });
        requested = response.status === "pending";
      }
      return {
        pending: response.status === "pending",
        isError: response.status === "conflict" || response.status === "unavailable",
      };
    } finally {
      busy = false;
      update({ loadingMore: false });
      const retryStart = sessionReadyPending && state.status === "fallback";
      sessionReadyPending = false;
      if (retryStart && !disposed) {
        void run("start");
      } else if (resumeRequested && !disposed) {
        resumeRequested = false;
        void run("resume");
      } else if (observationPending && !disposed) {
        observationPending = false;
        if (requested && !state.error && current.every((video) => observed(video.exposureId)))
          void run("advance");
      }
    }
  }
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start: () => run("start"),
    resume: () => run("resume"),
    loadMore: () => run("advance"),
    sessionReady() {
      if (disposed || state.status === "active") return;
      if (busy) sessionReadyPending = true;
      else void run("start");
    },
    observationChanged() {
      if (busy) observationPending = true;
      if (requested && !busy && !current.some((video) => !observed(video.exposureId)))
        void run("advance");
    },
    dispose() {
      disposed = true;
      listeners.clear();
      controller.dispose();
    },
  };
}
