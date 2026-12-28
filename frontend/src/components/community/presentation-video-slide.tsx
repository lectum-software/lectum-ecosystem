"use client";

import { Play, VolumeX } from "lucide-react";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePresentationExposureTracking } from "@/components/analytics/use-presentation-exposure-tracking";
import { PsychologistWhatsAppRedirectButton } from "@/components/psychologists/psychologist-whatsapp-redirect-button";
import {
  type FeedVideoCommands,
  useFeedVideoPlayback,
} from "@/components/ui/use-feed-video-playback";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { getVideoSoundEnabled, setVideoSoundEnabledByUser } from "@/lib/video-sound-preference";
import { getCommunityAuthorDisplayName } from "@/utils/community-display";
import { resolvePublicMediaUrl } from "@/utils/media";
import { toCommunityWhatsAppIdentity } from "./community-whatsapp-cta";
import { ContentVideoAuthor } from "./content-video-author";
import controls from "./content-video-controls.module.css";
import { ContentVideoHeader } from "./content-video-header";
import { ContentVideoPlayer } from "./content-video-player";
import { ReadingText } from "./content-video-reading-text";
import styles from "./content-video-viewer.module.css";
import type { PresentationContentVideo } from "./presentation-content-video";
import { useContentVideoProgress } from "./use-content-video-progress";
import { useContentVideoReady } from "./use-content-video-ready";

export function PresentationVideoSlide({
  item,
  active,
  initialTime,
  onNext,
  onClose,
  onNavigate,
  closeRef,
  onPanelChange,
  onSeekingChange,
}: {
  item: PresentationContentVideo;
  active: boolean;
  initialTime: number;
  onNext: () => void;
  onClose: () => void;
  onNavigate: (time: number) => void;
  closeRef: RefObject<HTMLButtonElement | null>;
  onPanelChange: (open: boolean) => void;
  onSeekingChange: (seeking: boolean) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pauseOwnedVideo = useCallback(() => videoRef.current?.pause(), []);
  const commandsRef = useRef<FeedVideoCommands | null>(null);
  const [panel, setPanel] = useState<"caption" | "preferences" | null>(null);
  const expanded = panel === "caption";
  const [seeking, setSeeking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(() => !getVideoSoundEnabled());
  const [time, setTime] = useState(initialTime);
  const [duration, setDuration] = useState(0);
  const blocked = useRef(false);
  const activeRef = useRef(active);
  const resume = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  useLayoutEffect(() => {
    activeRef.current = active;
    blocked.current = Boolean(panel) || seeking;
    if (!active || blocked.current) videoRef.current?.pause();
    return () => {
      activeRef.current = false;
      pauseOwnedVideo();
    };
  }, [active, panel, seeking, pauseOwnedVideo]);
  useEffect(() => {
    if (!active) return;
    onPanelChange(Boolean(panel));
    onSeekingChange(seeking);
    return () => {
      onPanelChange(false);
      onSeekingChange(false);
    };
  }, [active, panel, seeking, onPanelChange, onSeekingChange]);
  const play = useFeedVideoPlayback({
    videoRef,
    active,
    onMuted: setMuted,
    commandsRef,
    canPlay: () => activeRef.current && !blocked.current,
  });
  const trackVideo = usePresentationExposureTracking(item.distribution_exposure_id);
  const ready = useContentVideoReady({
    videoRef,
    trackVideo,
    initialTime,
    play,
    setDuration,
    setTime,
  });
  const progressFill = useContentVideoProgress(
    videoRef,
    active && !paused && !seeking,
    time,
    duration,
  );
  const changePanel = (value: typeof panel) => {
    blocked.current = Boolean(value) || seeking;
    if (value && !panel) {
      resume.current = Boolean(videoRef.current && !videoRef.current.paused);
      videoRef.current?.pause();
    }
    setPanel(value);
    if (!value && resume.current) {
      resume.current = false;
      requestAnimationFrame(() => void play());
    }
  };
  const toggle = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (panel) {
      changePanel(null);
      return;
    }
    if (videoRef.current?.paused) void commandsRef.current?.play();
    else commandsRef.current?.pause();
  };
  const navigate = () => {
    videoRef.current?.pause();
    onNavigate(videoRef.current?.currentTime ?? time);
  };
  const author = (
    <ContentVideoAuthor
      author={item.author}
      onClose={navigate}
      distributionExposureId={item.distribution_exposure_id}
    />
  );
  const finishSeek = () => {
    blocked.current = Boolean(panel);
    setSeeking(false);
    if (resume.current) void play();
    resume.current = false;
  };
  return (
    <fieldset
      className={styles.stage}
      data-reels-active={active ? "true" : undefined}
      data-reels-reading-open={panel ? "true" : undefined}
      aria-label="Vídeo atual"
      onKeyDown={(event) => {
        if (event.key === "Escape" && panel) {
          event.preventDefault();
          event.stopPropagation();
          changePanel(null);
        }
      }}
      onTouchStart={(event) => {
        suppressClick.current = false;
        if (
          panel ||
          (event.target as HTMLElement).closest(
            "a,button:not([data-lectum-video-surface]),input,[data-reels-reading]",
          )
        )
          return;
        const point = event.touches[0];
        touch.current = point ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchEnd={(event) => {
        const start = touch.current;
        touch.current = null;
        const point = event.changedTouches[0];
        if (start && point && Math.abs(point.clientY - start.y) > 8) suppressClick.current = true;
      }}
      onTouchCancel={() => {
        touch.current = null;
        suppressClick.current = true;
      }}
    >
      <div className={controls.videoViewport} data-lectum-caption-scope>
        <ContentVideoPlayer
          active={active}
          mediaKey={item.id}
          className={styles.player}
          onContentClick={toggle}
          onVideoElementReady={ready}
          src={resolvePublicMediaUrl(item.media_url) ?? item.media_url}
          title={getCommunityAuthorDisplayName(item.author)}
          videoProps={{
            loop: false,
            muted,
            onEnded: () => {
              if (activeRef.current && !blocked.current) onNext();
            },
            onLoadedMetadata: (event) => {
              const video = event.currentTarget;
              if (initialTime > 0 && initialTime < video.duration) video.currentTime = initialTime;
              setDuration(Number.isFinite(video.duration) ? video.duration : 0);
              void play();
            },
            onTimeUpdate: (event) => setTime(event.currentTarget.currentTime),
            onCanPlay: () => {
              void play();
            },
            onPlay: (event) => {
              if (!commandsRef.current?.canPlay()) event.currentTarget.pause();
              else setPaused(false);
            },
            onPause: () => setPaused(true),
            onVolumeChange: (event) => setMuted(event.currentTarget.muted),
          }}
        />
        <div className={styles.shade} />
        {expanded ? (
          <div className={styles.readingShade} data-panel="caption" aria-hidden="true" />
        ) : null}
        <ContentVideoHeader
          preferenceContext={{ professionalId: item.author.id }}
          preferencesOpen={active && panel === "preferences"}
          onPreferencesChange={(open) => changePanel(open ? "preferences" : null)}
          backRef={active ? closeRef : undefined}
          disabled={false}
          contextAvailable={false}
          contextOpen={false}
          contextChanged={false}
          onBack={onClose}
          onToggleContext={() => {}}
        />
        {!panel && (paused || muted) ? (
          <button
            className={styles.center}
            type="button"
            aria-label={paused ? "Reproduzir vídeo" : "Ativar som do vídeo"}
            onClick={paused ? toggle : () => setVideoSoundEnabledByUser(true)}
          >
            {paused ? <Play aria-hidden /> : <VolumeX aria-hidden />}
          </button>
        ) : null}
        {!panel ? (
          <>
            <div className={styles.rail} data-reels-overlay>
              <PsychologistWhatsAppRedirectButton
                className={styles.contact}
                aria-label={`Fale com ${getCommunityAuthorDisplayName(item.author)} pelo WhatsApp`}
                psychologist={toCommunityWhatsAppIdentity(item.author)}
                trackingContext={{
                  distributionExposureId: item.distribution_exposure_id,
                  pageKind: "community_feed",
                  targetType: "psychologist",
                  targetId: item.author.id,
                }}
                onClick={() => videoRef.current?.pause()}
              >
                <span className={styles.contactGlyph}>
                  <WhatsAppIcon aria-hidden />
                </span>
              </PsychologistWhatsAppRedirectButton>
            </div>
            <div
              className={styles.identity}
              data-lectum-video-bottom-overlay="true"
              data-reels-overlay
            >
              {author}
              {item.content ? (
                <button
                  className={styles.caption}
                  type="button"
                  onClick={() => changePanel("caption")}
                >
                  <span>{item.content}</span>
                  <b>mais</b>
                </button>
              ) : null}
            </div>
          </>
        ) : expanded ? (
          <div
            className={`${styles.reading} ${styles.expandedCaption}`}
            data-reels-reading
            data-lectum-video-bottom-overlay="true"
          >
            <div className={styles.readingHeading}>
              <div>{author}</div>
              <button className={styles.collapse} type="button" onClick={() => changePanel(null)}>
                menos
              </button>
            </div>
            <ReadingText>{item.content}</ReadingText>
          </div>
        ) : null}
        <div className={styles.progress} data-seeking={seeking || undefined}>
          <div className={styles.progressTrack} aria-hidden="true">
            <span ref={progressFill} className={styles.progressFill} />
          </div>
          <input
            className={styles.progressInput}
            aria-label="Progresso do vídeo"
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(time, duration || 1)}
            disabled={!duration || Boolean(panel)}
            onPointerDown={(event) => {
              event.stopPropagation();
              event.currentTarget.setPointerCapture(event.pointerId);
              resume.current = Boolean(videoRef.current && !videoRef.current.paused);
              blocked.current = true;
              setSeeking(true);
              videoRef.current?.pause();
            }}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (videoRef.current) videoRef.current.currentTime = value;
              setTime(value);
            }}
            onPointerUp={finishSeek}
            onPointerCancel={finishSeek}
            onLostPointerCapture={() => {
              if (seeking) finishSeek();
            }}
          />
        </div>
      </div>
    </fieldset>
  );
}
