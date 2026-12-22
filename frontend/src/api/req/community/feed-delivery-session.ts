import {
  type ContentExclusions,
  contentExclusionFilter,
  contentExclusionsKey,
  EMPTY_CONTENT_EXCLUSIONS,
} from "@/components/content-preferences/content-exclusion-filter";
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
  const retired = new Set<string>();
  const protectedVideo = (id: string) => controller.isProtected?.(id) ?? false;
  const pendingVideo = (video: FeedDeliveryVideo) =>
    allowed(video) &&
    (protectedVideo(video.exposureId) ||
      (!retired.has(video.exposureId) && !observed(video.exposureId)));
  let exclusionsKey = contentExclusionsKey(EMPTY_CONTENT_EXCLUSIONS);
  let filter = contentExclusionFilter(EMPTY_CONTENT_EXCLUSIONS, true);
  const allowed = (video: FeedDeliveryVideo) =>
    video.kind === "presentation"
      ? filter.allowsProfessional(video.professionalId)
      : filter.allows(video.post, video.professionalId);
  const visible = (videos: FeedDeliveryVideo[]): FeedDeliveryVideo[] =>
    videos
      .filter(allowed)
      .map((video) =>
        video.kind === "presentation" ? video : { ...video, post: filter.project(video.post) },
      );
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
    for (const change of delivery.changes ?? [])
      if (change.type === "retireVideo") retired.add(change.exposureId);
    for (const id of remaining) retired.delete(id);
    const removed = delivery.changes
      ? new Set(
          delivery.changes.flatMap((change) =>
            change.type === "contactedPro" ? [change.professionalId] : [],
          ),
        )
      : new Set(
          current
            .filter((video) => allowed(video) && !remaining.has(video.exposureId))
            .map((video) => video.professionalId),
        );
    const retained = current.filter(
      (video) => retired.has(video.exposureId) && protectedVideo(video.exposureId),
    );
    const missing = new Set(
      current
        .filter((video) => !remaining.has(video.exposureId) && !retained.includes(video))
        .map((video) => video.exposureId),
    );
    const history = append
      ? state.videos
      : state.videos.filter(
          (video) =>
            !removed.has(video.professionalId) &&
            (!delivery.changes || !missing.has(video.exposureId)),
        );
    const replaced = new Set(delivery.videos.map((video) => video.exposureId));
    const incoming = new Map(delivery.videos.map((video) => [video.exposureId, video]));
    const historyIds = new Set(history.map((video) => video.exposureId));
    // Updating a loaded delivery must not move a protected player to another slot.
    const reconciled = delivery.changes
      ? [
          ...history.map((video) => incoming.get(video.exposureId) ?? video),
          ...delivery.videos.filter((video) => !historyIds.has(video.exposureId)),
        ]
      : [...history.filter((video) => !replaced.has(video.exposureId)), ...delivery.videos];
    current = [...delivery.videos, ...retained];
    update({
      status: "active",
      videos: visible(
        reconciled.filter(
          (video) => !retired.has(video.exposureId) || protectedVideo(video.exposureId),
        ),
      ),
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
      if (current.some(pendingVideo)) return { pending: true };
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
      } else if (response.status === "disabled") {
        // A revoked/expired delivery is not a temporary network failure.
        current = [];
        requested = false;
        resumeRequested = false;
        observationPending = false;
        sessionReadyPending = false;
        update({
          status: "fallback",
          videos: [],
          revision: state.revision + 1,
          hasNext: false,
          error: false,
        });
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
        if (requested && !state.error && !current.some(pendingVideo)) void run("advance");
      } else if (
        action === "resume" &&
        requested &&
        !disposed &&
        !state.error &&
        !current.some(pendingVideo)
      ) {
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
    setExclusions(value: ContentExclusions, home: boolean) {
      if (disposed) return false;
      const scoped = { ...value, communityIds: home ? value.communityIds : [] };
      const key = contentExclusionsKey(scoped);
      if (key === exclusionsKey) return false;
      exclusionsKey = key;
      filter = contentExclusionFilter(scoped, home);
      update({
        videos: visible(state.videos),
        revision: state.revision + 1,
        hasNext: state.status === "active" ? true : state.hasNext,
      });
      // The next resume/advance remains authoritative; this never closes an observation.
      return true;
    },
    loadMore: () => run("advance"),
    sessionReady() {
      if (disposed || state.status === "active") return;
      if (busy) sessionReadyPending = true;
      else void run("start");
    },
    observationChanged() {
      const released = state.videos.filter(
        (video) => !retired.has(video.exposureId) || protectedVideo(video.exposureId),
      );
      if (released.length !== state.videos.length)
        update({ videos: released, revision: state.revision + 1 });
      if (busy) observationPending = true;
      if (requested && !busy && !current.some(pendingVideo)) void run("advance");
    },
    dispose() {
      disposed = true;
      listeners.clear();
      controller.dispose();
    },
  };
}
