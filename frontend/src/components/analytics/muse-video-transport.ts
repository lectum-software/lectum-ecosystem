import type { VideoMeasurementSnapshot } from "./muse-video-measurement";
export function createVideoMeasurementTransport(options: {
  permitted: () => boolean;
  send: (snapshot: VideoMeasurementSnapshot, signal: AbortSignal) => Promise<Response>;
  schedule?: (callback: () => void, delay: number) => () => void;
}) {
  const schedule =
    options.schedule ??
    ((callback, delay) => {
      const timer = setTimeout(callback, delay);
      return () => clearTimeout(timer);
    });
  let pending: VideoMeasurementSnapshot | null = null;
  let active: AbortController | null = null;
  let cancel: (() => void) | null = null;
  let stopped = false;
  let failures = 0;
  let identity: string | null = null;
  let highest = 0;
  const stop = () => {
    stopped = true;
    pending = null;
    active?.abort();
    cancel?.();
  };
  const drain = async () => {
    if (stopped || active || cancel || !pending) return;
    if (!options.permitted()) {
      stop();
      return;
    }
    const snapshot = pending;
    pending = null;
    const controller = new AbortController();
    active = controller;
    let retry = false;
    try {
      const response = await options.send(
        snapshot,
        AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
      );
      if (!options.permitted()) {
        stop();
        return;
      }
      if (response.status === 429 || response.status >= 500) retry = true;
      else if (response.status !== 200 || !(await response.json()).accepted) stop();
      else failures = 0;
    } catch {
      retry = true;
    } finally {
      active = null;
    }
    if (stopped) return;
    if (retry) {
      if (++failures >= 3) {
        stop();
        return;
      }
      pending ??= snapshot;
      cancel = schedule(() => {
        cancel = null;
        void drain();
      }, failures * 1000);
      return;
    }
    void drain();
  };
  return {
    enqueue(snapshot: VideoMeasurementSnapshot) {
      if (stopped || !options.permitted()) {
        stop();
        return;
      }
      const key = JSON.stringify([snapshot.observation_id, snapshot.exposure_id]);
      if (identity && identity !== key) {
        stop();
        return;
      }
      if (snapshot.revision <= highest) return;
      identity = key;
      highest = snapshot.revision;
      pending = snapshot;
      void drain();
    },
    stop,
  };
}
