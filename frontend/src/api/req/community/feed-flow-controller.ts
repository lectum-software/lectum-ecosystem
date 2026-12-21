import type { FeedFlowCommand, FeedFlowContext, FeedFlowResponse } from "./feed-flow-contract";

type Batch = Extract<FeedFlowResponse, { videos: unknown }>;
type Options = {
  stateId: string;
  context: FeedFlowContext;
  owner: () => string | null;
  client: {
    request: (command: FeedFlowCommand, signal?: AbortSignal) => Promise<FeedFlowResponse>;
  };
};

// Share this instance between feed and reels. It owns only the current delivery,
// never scores, observation counters or a second client-side queue.
export function createFeedFlowController(options: Options) {
  const owner = options.owner();
  const context = structuredClone(options.context);
  const stateId = options.stateId;
  let batch: Batch | null = null;
  let disposed = false;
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
      batch = structuredClone(result);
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
          { action: action === "start" ? "start" : "resume", stateId, context },
          controller.signal,
        ),
      );
      if (
        action !== "advance" ||
        (result.status !== "ready" && result.status !== "exhausted") ||
        result.revision >= 2_147_483_647 ||
        !current()
      )
        return result;
      return accept(
        await options.client.request(
          { action: "advance", stateId, context, revision: result.revision },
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
    getSnapshot: () => (current() && batch ? structuredClone(batch) : null),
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
