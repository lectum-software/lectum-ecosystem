export type LearningResetIdentity = {
  owner: string;
  token: string | null;
  body: Record<string, string>;
};
type Dependencies = {
  identity: () => LearningResetIdentity | null;
  send: (
    body: Record<string, string>,
    signal: AbortSignal,
    assertCurrent: () => void,
  ) => Promise<{ status: number; data: unknown }>;
  confirmed: (owner: string) => void;
  timeoutMs?: number;
};

export function createLearningResetClient({
  identity,
  send,
  confirmed,
  timeoutMs = 10_000,
}: Dependencies) {
  let busy = false;
  return async () => {
    const owner = identity();
    if (busy || !owner) throw Error("reset_unavailable");
    busy = true;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const assertCurrent = () => {
      if (controller.signal.aborted || JSON.stringify(identity()) !== JSON.stringify(owner))
        throw Error("reset_context_changed");
    };
    try {
      const result = await Promise.race([
        Promise.resolve().then(() => {
          assertCurrent();
          return send(owner.body, controller.signal, assertCurrent);
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(Error("reset_unavailable"));
          }, timeoutMs);
        }),
      ]);
      assertCurrent();
      if (
        result.status !== 200 ||
        !result.data ||
        typeof result.data !== "object" ||
        !("accepted" in result.data) ||
        result.data.accepted !== true
      )
        throw Error("reset_unavailable");
      confirmed(owner.owner);
    } finally {
      clearTimeout(timer);
      busy = false;
    }
  };
}
