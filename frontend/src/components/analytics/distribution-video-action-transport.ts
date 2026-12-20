export type DistributionVideoAction = "useful" | "save" | "share" | "favoriteProfessional";
export type VideoActionContext = {
  scope: string;
  visitor_id: string;
  session_id: string;
};
type Body = {
  exposureId: string;
  action: DistributionVideoAction;
  visitor_id: string;
  session_id: string;
  measurement_allowed: true;
};
type Options = {
  context: () => VideoActionContext | null;
  send: (body: Body, signal: AbortSignal) => Promise<unknown>;
  timeoutMs?: number;
};
const sameContext = (a: VideoActionContext, b: VideoActionContext | null) =>
  b !== null &&
  a.scope === b.scope &&
  a.visitor_id === b.visitor_id &&
  a.session_id === b.session_id;

// Capture before mutation; a later confirmation cannot inherit another account or consent.
export function createDistributionVideoActionTransport({
  context,
  send,
  timeoutMs = 1500,
}: Options) {
  const pending = new Set<string>();
  return {
    prepare(exposureId: string | null | undefined, action: DistributionVideoAction) {
      const identity = exposureId && exposureId.length <= 128 ? context() : null;
      let consumed = false;
      return async (confirmed: boolean) => {
        if (consumed || !confirmed || !identity || !exposureId) return;
        consumed = true;
        if (!sameContext(identity, context())) return;
        const key = JSON.stringify([identity, exposureId, action]);
        if (pending.has(key) || pending.size >= 20) return;
        pending.add(key);
        const controller = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const deadline = new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            controller.abort();
            resolve();
          }, timeoutMs);
        });
        try {
          const request = Promise.resolve()
            .then(async () => {
              if (!sameContext(identity, context())) return;
              await send(
                {
                  exposureId,
                  action,
                  visitor_id: identity.visitor_id,
                  session_id: identity.session_id,
                  measurement_allowed: true,
                },
                controller.signal,
              );
            })
            .catch(() => {});
          await Promise.race([request, deadline]);
        } finally {
          clearTimeout(timer);
          pending.delete(key);
        }
      };
    },
  };
}
