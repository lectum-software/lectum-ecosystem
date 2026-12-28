type Options = {
  permitted: () => boolean;
  settle: () => Promise<boolean>;
  send: (signal: AbortSignal) => Promise<Response>;
};

// Finishing is a lifecycle notification, never a client-authored skip or score.
export function createObservationFinalizer(options: Options) {
  let completed = false;
  let disposed = false;
  let pending: Promise<boolean> | null = null;
  const controller = new AbortController();
  const permitted = () => !disposed && options.permitted();
  return {
    pendingCompletion(): Promise<boolean> | null {
      return pending;
    },
    finish(): Promise<boolean> {
      if (!permitted()) return Promise.resolve(false);
      if (completed) return Promise.resolve(true);
      if (pending) return pending;
      pending = (async () => {
        try {
          // Let playback/visibility handlers finish their cumulative sample first.
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
          if (!permitted() || !(await options.settle()) || !permitted()) return false;
          const response = await options.send(
            AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
          );
          if (!permitted() || response.status !== 200) return false;
          const body: unknown = await response.json();
          completed = Boolean(
            permitted() &&
              body &&
              typeof body === "object" &&
              "accepted" in body &&
              body.accepted === true,
          );
          return completed;
        } catch {
          return false;
        } finally {
          pending = null;
        }
      })();
      return pending;
    },
    dispose() {
      disposed = true;
      controller.abort();
    },
  };
}
