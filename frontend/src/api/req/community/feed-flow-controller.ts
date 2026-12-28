import type { FeedFlowCommand, FeedFlowContext, FeedFlowResponse } from "./feed-flow-contract";
import type { FeedObservationCommand, FeedObservationResult } from "./feed-observation-client";

type Batch = Extract<FeedFlowResponse, { videos: unknown }>;
type Options = {
  stateId: string;
  previousStateId?: string;
  context: FeedFlowContext;
  owner: () => string | null;
  observed?: (exposureId: string) => boolean;
  protected?: (exposureId: string) => boolean;
  client: {
    request: (command: FeedFlowCommand, signal?: AbortSignal) => Promise<FeedFlowResponse>;
    close?: (
      command: FeedObservationCommand,
      signal: AbortSignal,
    ) => Promise<FeedObservationResult>;
  };
};

// Share this instance between feed and reels. It owns only the current delivery,
// never scores, observation counters or a second client-side queue.
export function createFeedFlowController(options: Options) {
  const owner = options.owner();
  const context = structuredClone(options.context);
  const stateId = options.stateId;
  let batch: Batch | null = null;
  let resumedBatch: Batch | null = null;
  let disposed = false;
  let disabled = false;
  let active: AbortController | null = null;
  const unavailable = (): FeedFlowResponse => ({ status: "unavailable" });
  function current() {
    if (disposed || !owner || owner !== options.owner()) {
      disposed = true;
      batch = null;
      active?.abort();
      return false;
    }
    return true;
  }
  function accept(result: FeedFlowResponse) {
    if (!current()) return unavailable();
    if (result.status === "ready" || result.status === "exhausted") {
      disabled = false;
      batch = structuredClone(result);
    } else if (result.status === "disabled") {
      disabled = true;
      batch = null;
      resumedBatch = null;
    } else if (result.status === "unavailable") batch = null;
    return result;
  }
  async function run(action: "start" | "resume" | "advance"): Promise<FeedFlowResponse> {
    if (!current()) return unavailable();
    if (active) return { status: "pending" };
    const controller = new AbortController();
    active = controller;
    try {
      // Closing observations increments the server revision. Resume also removes
      // contacted/hidden professionals before a new delivery can be requested.
      const result = accept(
        await options.client.request(
          action === "start"
            ? {
                action: "start",
                stateId,
                context,
                ...(options.previousStateId ? { previousStateId: options.previousStateId } : {}),
              }
            : { action: "resume", stateId, context },
          controller.signal,
        ),
      );
      resumedBatch =
        result.status === "ready" || result.status === "exhausted" ? structuredClone(result) : null;
      if (
        action !== "advance" ||
        (result.status !== "ready" && result.status !== "exhausted") ||
        result.revision >= 2_147_483_647 ||
        !current()
      )
        return result;
      let revision = result.revision;
      const protectedRetirement = () =>
        result.changes?.some(
          (change) => change.type === "retireVideo" && options.protected?.(change.exposureId),
        );
      if (
        protectedRetirement() ||
        result.videos.some((video) => options.protected?.(video.exposureId))
      )
        return { status: "pending" };
      const observed = options.observed;
      if (observed && result.videos.some((video) => !observed(video.exposureId)))
        return { status: "pending" };
      if (options.client.close) {
        for (const video of result.videos) {
          if (options.protected?.(video.exposureId)) return { status: "pending" };
          if (!current()) return unavailable();
          const closed = await options.client.close(
            { stateId, exposureId: video.exposureId, revision },
            controller.signal,
          );
          if (!current()) return unavailable();
          if (closed.status !== "closed") return { status: closed.status };
          revision = closed.revision;
          if (batch) batch.revision = revision;
        }
      }
      if (
        protectedRetirement() ||
        result.videos.some((video) => options.protected?.(video.exposureId))
      )
        return { status: "pending" };
      return accept(
        await options.client.request(
          { action: "advance", stateId, context, revision },
          controller.signal,
        ),
      );
    } catch {
      batch = null;
      return unavailable();
    } finally {
      active = null;
    }
  }
  return {
    isProtected: (exposureId: string) => Boolean(options.protected?.(exposureId)),
    isDisabled: () => disabled,
    getSnapshot: () => (current() && batch ? structuredClone(batch) : null),
    getResumedSnapshot: () => (current() && resumedBatch ? structuredClone(resumedBatch) : null),
    start: () => run("start"),
    resume: () => run("resume"),
    advance: () => run("advance"),
    dispose() {
      disposed = true;
      batch = null;
      active?.abort();
    },
  };
}
