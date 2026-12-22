type Holder = { video: HTMLVideoElement; active: boolean; finished: boolean };
const holders = new Map<string, Holder>();
const listeners = new Set<() => void>();
const modalSelector = 'dialog[open][aria-modal="true"], [aria-modal="true"]:not(dialog)';
let notificationPending = false;
const notify = () => {
  if (notificationPending) return;
  notificationPending = true;
  queueMicrotask(() => {
    notificationPending = false;
    for (const listener of listeners) listener();
  });
};

function visible(video: HTMLVideoElement) {
  const doc = video.ownerDocument;
  const win = doc.defaultView;
  if (!win || doc.visibilityState !== "visible" || video.ended) return false;
  if (doc.querySelector(modalSelector) && !video.closest(modalSelector)) return false;
  const rect = video.getBoundingClientRect();
  const width = Math.max(0, Math.min(rect.right, win.innerWidth) - Math.max(0, rect.left));
  const height = Math.max(0, Math.min(rect.bottom, win.innerHeight) - Math.max(0, rect.top));
  return rect.width > 0 && rect.height > 0 && width * height >= rect.width * rect.height * 0.8;
}

export function distributionPlaybackProtected(exposureId: string) {
  const holder = holders.get(exposureId);
  if (!holder || holder.finished) return false;
  // Latch visibility across pause, buffering, hidden tabs and modal handoff.
  holder.active ||= visible(holder.video);
  return holder.active;
}

function finishHolder(holder: Holder) {
  holder.finished = true;
  holder.active = false;
  notify();
}

export function finishDistributionPlayback(exposureId: string) {
  const holder = holders.get(exposureId);
  if (holder) finishHolder(holder);
}

export function protectDistributionPlayback(exposureId: string, video: HTMLVideoElement) {
  const holder: Holder = {
    video,
    active: distributionPlaybackProtected(exposureId),
    // Explicit passage survives the synchronous return to the inline owner.
    finished: holders.get(exposureId)?.finished ?? false,
  };
  holders.set(exposureId, holder);
  const playing = () => {
    holder.finished = false;
    holder.active = true;
  };
  const finish = () => finishHolder(holder);
  const observer =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.target !== video || holder.finished) continue;
              const doc = video.ownerDocument;
              const win = doc.defaultView;
              if (
                doc.visibilityState !== "visible" ||
                !win ||
                (doc.querySelector(modalSelector) && !video.closest(modalSelector))
              )
                continue;
              if (!video.ended && entry.isIntersecting && entry.intersectionRatio >= 0.8)
                holder.active = true;
              const rect = entry.boundingClientRect;
              if (
                holder.active &&
                !entry.isIntersecting &&
                rect.width > 0 &&
                rect.height > 0 &&
                (rect.bottom <= 0 || rect.top >= win.innerHeight)
              )
                finish();
            }
          },
          { threshold: [0, 0.8, 1] },
        );
  observer?.observe(video);
  video.addEventListener("playing", playing);
  video.addEventListener("ended", finish);
  return {
    finish,
    detach() {
      video.removeEventListener("playing", playing);
      video.removeEventListener("ended", finish);
      observer?.disconnect();
      // A synchronous inline/reels transfer settles before subscribers run.
      queueMicrotask(() => {
        if (holders.get(exposureId) !== holder) return;
        holders.delete(exposureId);
        if (holder.active) notify();
      });
    },
  };
}

export function subscribeDistributionPlaybackProtection(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
