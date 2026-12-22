import {
  type FeedFlowCommand,
  type FeedFlowResponse,
  feedFlowCommandSchema,
  feedFlowResponseSchema,
} from "./feed-flow-contract";

export type FeedFlowIdentity = {
  scope: string;
  visitor_id: string;
  session_id: string;
};
export type FeedFlowBody = FeedFlowCommand & {
  visitor_id: string;
  session_id: string;
  measurement_allowed: true;
  loadedVideoMemory?: "v1";
  themeCommunityIds?: string[];
  hiddenCommunityIds?: string[];
  hiddenProfessionalIds?: string[];
};
type Options = {
  identity: () => FeedFlowIdentity | null;
  send: (
    body: FeedFlowBody,
    signal: AbortSignal,
    assertCurrent: () => void,
  ) => Promise<{ status: number; data: unknown }>;
  timeoutMs?: number;
  beforeRequest?: (signal: AbortSignal) => Promise<void>;
  themeCommunityIds?: () => readonly string[];
  exclusions?: () => {
    hiddenCommunityIds: readonly string[];
    hiddenProfessionalIds: readonly string[];
  };
};
const unavailable = (): FeedFlowResponse => ({ status: "unavailable" });
const sameIdentity = (a: FeedFlowIdentity, b: FeedFlowIdentity | null) =>
  b !== null &&
  a.scope === b.scope &&
  a.visitor_id === b.visitor_id &&
  a.session_id === b.session_id;

export function withLoadedVideoMemory(send: Options["send"]): Options["send"] {
  let capability = true;
  return async (body, signal, assertCurrent) => {
    const result = await send(
      capability ? { ...body, loadedVideoMemory: "v1" } : body,
      signal,
      assertCurrent,
    );
    // Strict older servers reject the capability before running any transition.
    if (capability && result.status === 400) {
      capability = false;
      assertCurrent();
      return send(body, signal, assertCurrent);
    }
    return result;
  };
}

// One client belongs to one feed flow. The caller explicitly decides when to resume/advance.
export function createFeedFlowClient({
  identity,
  send,
  timeoutMs = 10_000,
  beforeRequest,
  themeCommunityIds,
  exclusions,
}: Options) {
  let busy = false;
  return {
    async request(input: FeedFlowCommand, signal?: AbortSignal): Promise<FeedFlowResponse> {
      const parsed = feedFlowCommandSchema.safeParse(input);
      const current = identity();
      if (!parsed.success || !current || signal?.aborted) return unavailable();
      const owner = { ...current };
      if (busy) return { status: "pending" };
      busy = true;
      const controller = new AbortController();
      const assertCurrent = () => {
        if (controller.signal.aborted || !sameIdentity(owner, identity()))
          throw new Error("feed_context_changed");
      };
      let timer: ReturnType<typeof setTimeout> | undefined;
      const canceled = new Promise<FeedFlowResponse>((resolve) => {
        controller.signal.addEventListener("abort", () => resolve(unavailable()), { once: true });
        timer = setTimeout(() => controller.abort(), timeoutMs);
      });
      const abort = () => controller.abort();
      signal?.addEventListener("abort", abort, { once: true });
      try {
        const request = Promise.resolve()
          .then(async (): Promise<FeedFlowResponse> => {
            assertCurrent();
            try {
              await beforeRequest?.(controller.signal);
            } catch {
              // Measurement is optional; identity and cancellation remain mandatory.
            }
            assertCurrent();
            const themes =
              parsed.data.context.surface === "home" ? themeCommunityIds?.() : undefined;
            const hidden = exclusions?.();
            if (
              [themes, hidden?.hiddenCommunityIds, hidden?.hiddenProfessionalIds].some(
                (ids) =>
                  ids &&
                  (ids.length > 500 ||
                    ids.some((id) => typeof id !== "string" || !id.length || id.length > 128)),
              )
            )
              return unavailable();
            const body: FeedFlowBody = {
              ...parsed.data,
              visitor_id: owner.visitor_id,
              session_id: owner.session_id,
              measurement_allowed: true,
              ...(themes?.length ? { themeCommunityIds: [...new Set(themes)] } : {}),
              ...(hidden?.hiddenCommunityIds.length && parsed.data.context.surface === "home"
                ? { hiddenCommunityIds: [...new Set(hidden.hiddenCommunityIds)] }
                : {}),
              ...(hidden?.hiddenProfessionalIds.length
                ? { hiddenProfessionalIds: [...new Set(hidden.hiddenProfessionalIds)] }
                : {}),
            };
            const result = await send(body, controller.signal, assertCurrent);
            assertCurrent();
            if (result.status === 204) return { status: "disabled" };
            if (result.status !== 200 && result.status !== 409) return unavailable();
            const response = feedFlowResponseSchema.safeParse(result.data);
            if (!response.success) return unavailable();
            const data = response.data;
            if (result.status === 409) return data.status === "conflict" ? data : unavailable();
            if (data.status === "ready" || data.status === "exhausted") {
              if (data.stateId !== body.stateId) return unavailable();
              const context = body.context;
              if (
                context.surface === "community" &&
                data.videos.some(
                  (video) =>
                    video.kind !== "presentation" &&
                    video.post.community.slug !== context.communitySlug,
                )
              )
                return unavailable();
              if (
                body.action === "advance" &&
                data.revision !== body.revision + 1 &&
                !(data.status === "exhausted" && data.revision === body.revision)
              )
                return unavailable();
            }
            return data;
          })
          .catch(unavailable);
        return await Promise.race([request, canceled]);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        busy = false;
      }
    },
  };
}
