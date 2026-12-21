import type { DistributionPlaybackInterval } from "./distribution-playback";

export type ExposureSnapshot = {
  exposureId: string;
  visitor_id: string;
  session_id: string;
  measurement_allowed: true;
  intervals: DistributionPlaybackInterval[];
};

type Options = {
  permitted: () => boolean;
  send: (snapshot: ExposureSnapshot, signal: AbortSignal) => Promise<Response>;
  schedule?: (callback: () => void, delayMs: number) => () => void;
};

const scheduleDefault = (callback: () => void, delayMs: number) => {
  const timer = setTimeout(callback, delayMs);
  return () => clearTimeout(timer);
};

// One cumulative snapshot in flight, one latest replacement, no persistent outbox.
export function createExposureTransport({ permitted, send, schedule = scheduleDefault }: Options) {
  let pending: ExposureSnapshot | null = null;
  let request: AbortController | null = null;
  let cancelRetry: (() => void) | null = null;
  let stopped = false;
  let failures = 0;
  let identity: string | null = null;
  let acceptedMs = 0;
  let queuedMs = 0;
  let retentionSupported = false;
  const waiters = new Set<(settled: boolean) => void>();
  const notify = () => {
    if (!stopped && (request || pending || cancelRetry)) return;
    const settled = !stopped && acceptedMs >= queuedMs;
    for (const finish of [...waiters]) finish(settled);
  };

  const stop = () => {
    stopped = true;
    pending = null;
    cancelRetry?.();
    cancelRetry = null;
    request?.abort();
    notify();
  };
  const allowed = () => {
    if (stopped) return false;
    if (permitted()) return true;
    stop();
    return false;
  };
  const milliseconds = (snapshot: ExposureSnapshot) =>
    snapshot.intervals.reduce((sum, interval) => sum + interval.endMs - interval.startMs, 0);

  const drain = async () => {
    if (!allowed() || request || cancelRetry || !pending) return;
    const snapshot = pending;
    pending = null;
    const controller = new AbortController();
    request = controller;
    const cancelTimeout = schedule(() => controller.abort(), 10_000);
    let retryable = false;
    try {
      const enriched = retentionSupported;
      const payload = enriched
        ? snapshot
        : {
            ...snapshot,
            intervals: snapshot.intervals.map((interval) => ({
              startMs: interval.startMs,
              endMs: interval.endMs,
              visibleFraction: interval.visibleFraction,
              playing: interval.playing,
              buffering: interval.buffering,
              documentVisible: interval.documentVisible,
            })),
          };
      const response = await send(payload, controller.signal);
      if (!allowed()) return;
      if (response.status === 429 || response.status >= 500) {
        retryable = true;
      } else if (response.status === 200) {
        const body: unknown = await response.json().catch(() => null);
        if (!allowed()) return;
        if (body && typeof body === "object" && "accepted" in body && body.accepted === true) {
          acceptedMs = Math.max(acceptedMs, milliseconds(snapshot));
          failures = 0;
          if (!enriched && "retentionSupported" in body && body.retentionSupported === true) {
            retentionSupported = true;
            // Backfill the same issued exposure, even if playback has already ended.
            if (snapshot.intervals.some((interval) => interval.mediaStartMs !== undefined))
              pending ??= snapshot;
          }
        } else stop();
      } else {
        // Disabled, rejected or incompatible routes must not become retry loops.
        stop();
      }
    } catch {
      retryable = true;
    } finally {
      cancelTimeout();
      request = null;
    }
    if (!allowed()) return;
    if (retryable) {
      failures += 1;
      if (failures >= 3) {
        stop();
        return;
      }
      pending ??= snapshot;
      cancelRetry = schedule(() => {
        cancelRetry = null;
        void drain();
      }, failures * 2_000);
      return;
    }
    void drain();
    notify();
  };

  return {
    enqueue(snapshot: ExposureSnapshot) {
      if (!allowed() || snapshot.intervals.length === 0) return;
      const key = JSON.stringify([snapshot.exposureId, snapshot.visitor_id, snapshot.session_id]);
      if (identity !== null && identity !== key) {
        stop();
        return;
      }
      identity = key;
      if (milliseconds(snapshot) <= Math.max(acceptedMs, queuedMs)) return;
      if (pending && milliseconds(snapshot) <= milliseconds(pending)) return;
      queuedMs = milliseconds(snapshot);
      pending = { ...snapshot, intervals: snapshot.intervals.map((interval) => ({ ...interval })) };
      void drain();
    },
    stop,
    waitUntilSettled(timeoutMs = 15_000): Promise<boolean> {
      if (!allowed()) return Promise.resolve(false);
      if (!request && !pending && !cancelRetry) return Promise.resolve(acceptedMs >= queuedMs);
      return new Promise((resolve) => {
        const finish = (value: boolean) => {
          clearTimeout(timer);
          waiters.delete(finish);
          resolve(value);
        };
        const timer = setTimeout(() => finish(false), timeoutMs);
        waiters.add(finish);
      });
    },
  };
}
