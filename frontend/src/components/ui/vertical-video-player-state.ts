import { type RefObject, useEffect } from "react";
import { getReadableVideoDuration } from "./vertical-video-player-support";

type Snapshot = { paused: boolean; muted: boolean; duration: number; currentTime: number };
const events = [
  "durationchange",
  "ended",
  "loadedmetadata",
  "pause",
  "play",
  "timeupdate",
  "volumechange",
];

export function observeVideoPlayerState(
  video: HTMLVideoElement,
  onState: (state: Snapshot) => void,
) {
  const sync = () =>
    onState({
      paused: video.paused || video.ended,
      muted: video.muted || video.volume <= 0,
      duration: getReadableVideoDuration(video),
      currentTime: video.currentTime || 0,
    });
  sync();
  for (const event of events) video.addEventListener(event, sync);
  return () => {
    for (const event of events) video.removeEventListener(event, sync);
  };
}

export function useVideoPlayerState({
  enabled,
  minimal,
  version,
  videoRef,
  isSeekingRef,
  setIsPaused,
  setIsMuted,
  setDuration,
  setCurrentTime,
}: {
  enabled: boolean;
  minimal: boolean;
  version: number;
  videoRef: RefObject<HTMLVideoElement | null>;
  isSeekingRef: RefObject<boolean>;
  setIsPaused: (value: boolean) => void;
  setIsMuted: (value: boolean) => void;
  setDuration: (value: number) => void;
  setCurrentTime: (value: number) => void;
}) {
  useEffect(() => {
    // Reattach when expansion replaces the video element.
    void version;
    const video = videoRef.current;
    if (!enabled || !video) return;
    if (minimal) video.playbackRate = 1;
    return observeVideoPlayerState(video, (state) => {
      setIsPaused(state.paused);
      setIsMuted(state.muted);
      setDuration(state.duration);
      if (!isSeekingRef.current) setCurrentTime(state.currentTime);
    });
  }, [
    enabled,
    minimal,
    version,
    videoRef,
    isSeekingRef,
    setIsPaused,
    setIsMuted,
    setDuration,
    setCurrentTime,
  ]);
}
