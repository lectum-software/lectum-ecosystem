// Synchronization is best effort: telemetry failure must not block navigation.
export async function waitForObservationDelivery(
  deliveries: readonly Promise<unknown>[],
  signal: AbortSignal,
  timeoutMs = 1500,
): Promise<void> {
  const settled = Promise.allSettled(deliveries);
  if (!deliveries.length || signal.aborted) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort = () => {};
  const interrupted = new Promise<void>((resolve) => {
    abort = resolve;
    signal.addEventListener("abort", abort, { once: true });
    timer = setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([settled, interrupted]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}
