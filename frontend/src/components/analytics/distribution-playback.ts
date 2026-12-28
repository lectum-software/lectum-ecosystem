export type DistributionPlaybackInterval = {
  startMs: number;
  endMs: number;
  visibleFraction: number;
  playing: boolean;
  buffering: boolean;
  documentVisible: boolean;
  mediaStartMs?: number;
  mediaEndMs?: number;
  playbackRate?: number;
};

export type PlaybackSample = {
  elapsedMs: number;
  mediaSeconds: number;
  playbackRate: number;
  visibleFraction: number;
  playing: boolean;
  buffering: boolean;
  documentVisible: boolean;
};

const MAX_INTERVALS = 1_000;
const MAX_SAMPLE_GAP_MS = 1_000;

const eligible = (sample: PlaybackSample) =>
  Number.isFinite(sample.elapsedMs) &&
  sample.elapsedMs >= 0 &&
  Number.isFinite(sample.mediaSeconds) &&
  sample.mediaSeconds >= 0 &&
  Number.isFinite(sample.playbackRate) &&
  sample.playbackRate > 0 &&
  sample.playbackRate <= 16 &&
  sample.visibleFraction >= 0.8 &&
  sample.visibleFraction <= 1 &&
  sample.playing &&
  !sample.buffering &&
  sample.documentVisible;

// Cumulative snapshots allow retries without charging the same exposure twice.
export class DistributionPlaybackAccumulator {
  private previous: PlaybackSample | null = null;
  private intervals: DistributionPlaybackInterval[] = [];

  boundary() {
    this.previous = null;
  }

  clear() {
    this.boundary();
    this.intervals = [];
  }

  sample(current: PlaybackSample) {
    const previous = this.previous;
    this.previous = { ...current };
    if (!previous || !eligible(previous) || !eligible(current)) return;
    const wallMs = current.elapsedMs - previous.elapsedMs;
    const mediaMs = (current.mediaSeconds - previous.mediaSeconds) * 1_000;
    if (
      wallMs <= 0 ||
      wallMs > MAX_SAMPLE_GAP_MS ||
      mediaMs <= 0 ||
      previous.playbackRate !== current.playbackRate ||
      mediaMs > wallMs * current.playbackRate + 250
    )
      return;

    // A stalled playhead cannot earn wall-clock time; faster playback earns real time only.
    const startMs = Math.round(previous.elapsedMs);
    let endMs = Math.round(previous.elapsedMs + Math.min(wallMs, mediaMs / current.playbackRate));
    if (endMs <= startMs || endMs > 2_147_483_647) return;
    const mediaStartMs = Math.round(previous.mediaSeconds * 1_000);
    const observedMediaEndMs = Math.round(current.mediaSeconds * 1_000);
    let predictedMediaEndMs = mediaStartMs + (endMs - startMs) * current.playbackRate;
    if (predictedMediaEndMs - observedMediaEndMs > 2) {
      endMs = startMs + Math.floor((observedMediaEndMs - mediaStartMs) / current.playbackRate);
      predictedMediaEndMs = mediaStartMs + (endMs - startMs) * current.playbackRate;
    }
    if (endMs <= startMs) return;
    // Preserve actual boundaries when integer clock rounding explains the difference.
    const mediaEndMs =
      Math.abs(observedMediaEndMs - predictedMediaEndMs) <= 2
        ? observedMediaEndMs
        : Math.min(Math.round(current.mediaSeconds * 1_000), Math.round(predictedMediaEndMs));
    if (mediaEndMs <= mediaStartMs || !Number.isSafeInteger(mediaEndMs)) return;
    const last = this.intervals.at(-1);
    if (
      last &&
      startMs === last.endMs &&
      mediaStartMs === last.mediaEndMs &&
      current.playbackRate === last.playbackRate &&
      last.mediaStartMs !== undefined &&
      Math.abs(mediaEndMs - last.mediaStartMs - (endMs - last.startMs) * current.playbackRate) <= 2
    ) {
      last.endMs = endMs;
      last.mediaEndMs = mediaEndMs;
      return;
    }
    // Never evict earlier intervals: the server consumes monotonic cumulative evidence.
    if (this.intervals.length >= MAX_INTERVALS) return;
    this.intervals.push({
      startMs,
      endMs,
      visibleFraction: 0.8,
      playing: true,
      buffering: false,
      documentVisible: true,
      mediaStartMs,
      mediaEndMs,
      playbackRate: current.playbackRate,
    });
  }

  snapshot() {
    return this.intervals.map((interval) => ({ ...interval }));
  }
}

type PlaybackObserverOptions = {
  video: HTMLVideoElement;
  permitted: () => boolean;
  onSnapshot: (intervals: DistributionPlaybackInterval[]) => void;
  onPassed?: () => void;
  accumulator?: DistributionPlaybackAccumulator;
  startedAt?: number;
};

// The caller must bind this collector to a server-issued exposure and consent scope.
// No identity, network, storage or legacy analytics is created here.
export function observeDistributionPlayback({
  video,
  permitted,
  onSnapshot,
  onPassed,
  accumulator = new DistributionPlaybackAccumulator(),
  startedAt: sharedStartedAt,
}: PlaybackObserverOptions) {
  const doc = video.ownerDocument;
  const win = doc.defaultView;
  if (!win || !permitted() || typeof IntersectionObserver === "undefined") return () => {};
  const startedAt = sharedStartedAt ?? win.performance.now();
  accumulator.boundary();
  let visibleFraction = 0;
  let buffering = video.readyState < 3;
  let stopped = false;
  let pageActive = true;
  let entered = false;
  let passed = false;
  let lastEffectiveMs = 0;
  let playbackStarted = false;
  const removers: (() => void)[] = [];
  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    win.clearInterval(timer);
    observer.disconnect();
    for (const remove of removers) remove();
  };
  const allowed = () => {
    if (stopped) return false;
    if (permitted()) return true;
    accumulator.clear();
    cleanup();
    return false;
  };
  const sample = (finishing = false) => {
    if (!allowed()) return;
    if (video.currentTime > 0 && video.readyState >= 3) playbackStarted = true;
    accumulator.sample({
      elapsedMs: win.performance.now() - startedAt,
      mediaSeconds: video.currentTime,
      playbackRate: video.playbackRate,
      visibleFraction,
      playing: !video.seeking && (finishing || (!video.paused && !video.ended)),
      buffering: buffering || video.readyState < 3,
      documentVisible: pageActive && doc.visibilityState === "visible",
    });
  };
  const flush = () => {
    if (!allowed()) return;
    const intervals = accumulator.snapshot();
    const effectiveMs = intervals.reduce(
      (sum, interval) => sum + interval.endMs - interval.startMs,
      0,
    );
    if (effectiveMs <= lastEffectiveMs) return;
    // A failed consumer may retry the same snapshot without inflating the persisted total.
    try {
      onSnapshot(intervals);
      lastEffectiveMs = effectiveMs;
    } catch {
      // Measurement must never interrupt playback.
    }
  };
  const boundary = () => {
    accumulator.boundary();
  };
  const listen = (target: EventTarget, name: string, handler: () => void) => {
    target.addEventListener(name, handler);
    removers.push(() => target.removeEventListener(name, handler));
  };
  const observer = new IntersectionObserver(
    (entries) => {
      if (!allowed()) return;
      for (const entry of entries) {
        if (entry.target !== video) continue;
        if (entry.isIntersecting) entered = true;
        // A real scroll past the active player, not display:none or a modal handoff.
        if (
          onPassed &&
          !passed &&
          entered &&
          !entry.isIntersecting &&
          entry.boundingClientRect.bottom <= 0 &&
          entry.boundingClientRect.width > 0 &&
          entry.boundingClientRect.height > 0 &&
          pageActive &&
          doc.visibilityState === "visible" &&
          (!doc.querySelector('[aria-modal="true"]') || video.closest('[aria-modal="true"]'))
        ) {
          passed = true;
          flush();
          onPassed();
        }
        boundary();
        visibleFraction = entry.isIntersecting ? entry.intersectionRatio : 0;
      }
      sample();
    },
    { threshold: [0, 0.8, 1] },
  );
  observer.observe(video);
  for (const name of ["waiting", "stalled", "seeking"]) {
    listen(video, name, () => {
      buffering = true;
      boundary();
      flush();
    });
  }
  for (const name of ["playing", "canplay", "seeked"]) {
    listen(video, name, () => {
      buffering = video.readyState < 3;
      boundary();
      sample();
    });
  }
  for (const name of ["pause", "ended", "ratechange"]) {
    listen(video, name, () => {
      // The playhead may advance after the last timer tick before pause/end.
      if (name !== "ratechange") sample(true);
      boundary();
      flush();
    });
  }
  listen(doc, "visibilitychange", () => {
    boundary();
    flush();
    sample();
  });
  listen(win, "pagehide", () => {
    pageActive = false;
    boundary();
    flush();
  });
  listen(win, "pageshow", () => {
    pageActive = true;
    boundary();
    sample();
  });
  listen(video, "emptied", () => {
    boundary();
    flush();
    // Initial HLS attachment empties the element before any playback exists.
    // A later source replacement must still retire the old exposure collector.
    if (playbackStarted) cleanup();
    else buffering = true;
  });
  let ticks = 0;
  const timer = win.setInterval(() => {
    sample();
    ticks += 1;
    if (ticks % 20 === 0) flush();
  }, 250);
  return () => {
    if (stopped) return;
    boundary();
    flush();
    cleanup();
  };
}
