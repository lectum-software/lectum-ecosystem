import { createVideoMeasurement, type VideoMeasurementSnapshot } from "./muse-video-measurement";

export function observeMuseVideo(options: {
  video: HTMLVideoElement;
  exposureId: string;
  permitted: () => boolean;
  emit: (snapshot: VideoMeasurementSnapshot) => void;
}) {
  const { video, permitted, emit } = options;
  const doc = video.ownerDocument,
    win = doc.defaultView;
  if (!win || !permitted() || typeof IntersectionObserver === "undefined") return () => {};
  const collector = createVideoMeasurement(crypto.randomUUID(), options.exposureId);
  const start = win.performance.now();
  const clock = () => Math.max(0, Math.round(win.performance.now() - start));
  let fraction = 0,
    stopped = false,
    ticks = 0,
    pageActive = true;
  let ended = false,
    previouslyMuted = video.muted || video.volume === 0;
  let previousMedia = video.currentTime;
  const removers: (() => void)[] = [];
  const obscured = () => {
    const modal = doc.querySelector('[aria-modal="true"]');
    return Boolean(modal?.getClientRects().length && !modal.contains(video));
  };
  const sample = (finishing = false) => {
    if (stopped) return;
    if (!permitted()) {
      dispose();
      return;
    }
    // Count automatic replay only at a continuous end-to-start wrap, never a seek.
    if (
      !video.seeking &&
      video.loop &&
      Number.isFinite(video.duration) &&
      previousMedia >= video.duration - 0.5 &&
      video.currentTime <= 0.5
    )
      collector.event("repeat", clock());
    previousMedia = video.currentTime;
    collector.sample({
      elapsedMs: clock(),
      mediaSeconds: video.currentTime,
      playbackRate: video.playbackRate,
      visibleFraction: fraction,
      playing: !video.seeking && (finishing || (!video.paused && !video.ended)),
      buffering: video.readyState < 3 || Boolean(video.error),
      documentVisible: pageActive && doc.visibilityState === "visible" && !obscured(),
    });
  };
  const flush = () => {
    if (!stopped && permitted()) emit(collector.snapshot());
  };
  const dispose = () => {
    if (stopped) return;
    stopped = true;
    win.clearInterval(timer);
    observer.disconnect();
    for (const remove of removers) remove();
  };
  const finish = (reason: "scroll_pass" | "hidden" | "detached") => {
    if (stopped) return;
    sample();
    if (!stopped && permitted()) emit(collector.snapshot(ended ? "ended" : reason));
    dispose();
  };
  const listen = (target: EventTarget, name: string, action: () => void) => {
    const guarded = () => {
      if (!permitted()) {
        dispose();
        return;
      }
      action();
    };
    target.addEventListener(name, guarded);
    removers.push(() => target.removeEventListener(name, guarded));
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.target !== video || stopped) continue;
        sample();
        const passed =
          fraction > 0 &&
          !entry.isIntersecting &&
          entry.boundingClientRect.bottom <= 0 &&
          entry.boundingClientRect.width > 0 &&
          entry.boundingClientRect.height > 0 &&
          doc.visibilityState === "visible" &&
          !obscured();
        collector.boundary();
        fraction = entry.isIntersecting ? entry.intersectionRatio : 0;
        sample();
        if (passed) finish("scroll_pass");
      }
    },
    { threshold: [0, 0.8, 1] },
  );
  observer.observe(video);
  for (const kind of ["error", "waiting", "stalled", "pause", "ended"] as const)
    listen(video, kind, () => {
      if (stopped || !permitted()) return;
      sample(kind === "pause" || kind === "ended");
      collector.event(kind, clock());
      collector.boundary();
      if (kind === "ended") ended = true;
      flush();
    });
  listen(video, "playing", () => {
    if (ended) collector.event("repeat", clock());
    ended = false;
    collector.boundary();
    sample();
  });
  for (const event of ["seeking", "seeked", "ratechange"])
    listen(video, event, () => {
      collector.boundary();
      sample();
    });
  listen(video, "volumechange", () => {
    const muted = video.muted || video.volume === 0;
    if (previouslyMuted && !muted) {
      collector.event("unmute", clock());
      flush();
    }
    previouslyMuted = muted;
  });
  listen(doc, "visibilitychange", () => {
    collector.boundary();
    flush();
    sample();
  });
  listen(win, "pagehide", () => {
    pageActive = false;
    collector.boundary();
    flush();
  });
  listen(win, "pageshow", () => {
    pageActive = true;
    collector.boundary();
    sample();
  });
  const timer = win.setInterval(() => {
    sample();
    if (++ticks % 20 === 0) flush();
  }, 250);
  sample();
  flush();
  return () => finish("detached");
}
