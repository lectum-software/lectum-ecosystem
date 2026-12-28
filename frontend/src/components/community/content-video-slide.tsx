"use client";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Bookmark, MessageCircle, Play, Share2, VolumeX } from "lucide-react";
import Link from "next/link";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSavePost, useSaveReply, useVotePost } from "@/api/callers/posts";
import type { PostContentVideo } from "@/api/generator/types/posts";
import { useContentVideoWatchTracking } from "@/components/analytics/content-video-watch-tracker";
import { prepareDistributionVideoAction } from "@/components/analytics/distribution-video-action-binding";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";
import { PsychologistWhatsAppRedirectButton } from "@/components/psychologists/psychologist-whatsapp-redirect-button";
import {
  type FeedVideoCommands,
  useFeedVideoPlayback,
} from "@/components/ui/use-feed-video-playback";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useLectumDirectShare } from "@/hooks/use-lectum-direct-share";
import { getVideoSoundEnabled, setVideoSoundEnabledByUser } from "@/lib/video-sound-preference";
import { getCommunityAuthorDisplayName } from "@/utils/community-display";
import { resolvePublicMediaUrl } from "@/utils/media";
import {
  publicCommunityPostFocusedReplyHref,
  publicCommunityPostHref,
} from "@/utils/public-routes";
import { toCommunityWhatsAppIdentity } from "./community-whatsapp-cta";
import { ContentVideoAuthor } from "./content-video-author";
import { ContentVideoCommentsSheet } from "./content-video-comments-sheet";
import controls from "./content-video-controls.module.css";
import { ContentVideoHeader } from "./content-video-header";
import {
  ContentVideoInlineComposer,
  type ContentVideoInlineComposerState,
} from "./content-video-inline-composer";
import {
  isContentVideoInteractionBlocking,
  useContentVideoInteractionSync,
} from "./content-video-interaction-refresh";
import { ContentVideoInteractionStatus } from "./content-video-interaction-status";
import { contentVideoShareHref } from "./content-video-link";
import { ContentVideoPlayer } from "./content-video-player";
import { ReadingText } from "./content-video-reading-text";
import styles from "./content-video-viewer.module.css";
import { useContentVideoProgress } from "./use-content-video-progress";
import { useContentVideoReady } from "./use-content-video-ready";

type Panel = "caption" | "parent" | "comments" | "preferences" | null;
export const ContentVideoSlide = ({
  item,
  active,
  interactionRevision = 0,
  initialTime,
  changedDiscussion,
  onNext,
  onPrevious,
  onClose,
  onNavigate,
  createPostOpen,
  onCreatePost,
  closeRef,
  onInteraction,
  onPanelChange,
  onSeekingChange,
}: {
  item: PostContentVideo;
  active: boolean;
  interactionRevision?: number;
  initialTime: number;
  changedDiscussion: boolean;
  onNext: () => void;
  onPrevious: () => void;
  onClose: () => void;
  onNavigate: (time: number) => void;
  createPostOpen: boolean;
  onCreatePost: () => void;
  closeRef: RefObject<HTMLButtonElement | null>;
  onInteraction: (patch: Partial<PostContentVideo>, revalidatedRevision?: number) => void;
  onPanelChange: (open: boolean) => void;
  onSeekingChange: (seeking: boolean) => void;
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pauseOwnedVideo = useCallback(() => videoRef.current?.pause(), []);
  const activeRef = useRef(active);
  const commandsRef = useRef<FeedVideoCommands | null>(null);
  useLayoutEffect(() => {
    activeRef.current = active;
    if (!active) videoRef.current?.pause();
    return () => {
      activeRef.current = false;
      pauseOwnedVideo();
    };
  }, [active, pauseOwnedVideo]);
  const [panel, setPanel] = useState<Panel>(null);
  const commentsButton = useRef<HTMLButtonElement | null>(null);
  const restoreCommentsFocus = useRef(false);
  const panelRef = useRef<Panel>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(() => !getVideoSoundEnabled());
  const [time, setTime] = useState(initialTime);
  const [duration, setDuration] = useState(0);
  const [seeking, setSeeking] = useState(false);
  const seekingRef = useRef(false);
  const progressFill = useContentVideoProgress(
    videoRef,
    active && !paused && !seeking,
    time,
    duration,
  );
  const seekPointer = useRef<number | null>(null);
  const { current_user_vote: vote, upvotes_count: upvotes, saved } = item;
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState(false);
  const [composerState, setComposerState] = useState<ContentVideoInlineComposerState>({
    busy: false,
    hasDraft: false,
    submitting: false,
  });
  const { interactionSync, refreshAfterSubmit, refreshInteractions } =
    useContentVideoInteractionSync(
      queryClient,
      item,
      onInteraction,
      active && !panel && !composerState.busy,
      interactionRevision,
    );
  const unavailable = interactionSync === "unavailable";
  const syncingInteractions = isContentVideoInteractionBlocking(interactionSync);
  useLayoutEffect(() => {
    activeRef.current = active && !unavailable;
    if (unavailable) videoRef.current?.pause();
  }, [active, unavailable]);
  const composerBusyRef = useRef(false);
  const createPostOpenRef = useRef(createPostOpen);
  useLayoutEffect(() => {
    createPostOpenRef.current = createPostOpen;
    if (createPostOpen) videoRef.current?.pause();
  }, [createPostOpen]);
  const onComposerBusyChange = useCallback((busy: boolean) => {
    composerBusyRef.current = busy;
    if (busy) videoRef.current?.pause();
  }, []);
  useEffect(() => {
    if (active)
      onPanelChange(Boolean(panel) || syncingInteractions || composerState.busy || createPostOpen);
  }, [active, panel, syncingInteractions, composerState.busy, createPostOpen, onPanelChange]);
  const canLeave = () => !composerState.submitting;
  const requestClose = () => {
    if (canLeave()) onClose();
  };
  const resumeAfterPanel = useRef(false);
  const resumeAfterSeek = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const voteMutation = useVotePost(item.post_id);
  const conversion = useProgressiveConversion();
  const postSave = useSavePost(item.post_id);
  const replySave = useSaveReply(item.post_id, item.reply_id ?? "");
  const { shareLectumTarget, isSharing } = useLectumDirectShare();
  const trackVideo = useContentVideoWatchTracking({
    targetId: item.reply_id ?? item.post_id,
    targetType: item.reply_id ? "reply" : "post",
    videoUrl: item.media_url,
    distributionExposureId: item.distribution_exposure_id,
  });
  const href = item.reply_id
    ? publicCommunityPostFocusedReplyHref(item.community.slug, item.post_id, item.reply_id)
    : publicCommunityPostHref(item.community.slug, item.post_id);

  const play = useFeedVideoPlayback({
    videoRef,
    active,
    onMuted: setMuted,
    commandsRef,
    canPlay: () =>
      !composerBusyRef.current &&
      !createPostOpenRef.current &&
      activeRef.current &&
      !panelRef.current &&
      !seekingRef.current,
  });
  const ready = useContentVideoReady({
    videoRef,
    trackVideo,
    initialTime,
    play,
    setDuration,
    setTime,
  });

  useEffect(() => {
    if (restoreCommentsFocus.current && !panel && !syncingInteractions && active) {
      const focused = document.activeElement;
      if (
        focused === document.body ||
        focused === commentsButton.current?.closest("dialog[data-reels-viewer]")
      ) {
        commentsButton.current?.focus({ preventScroll: true });
      }
      restoreCommentsFocus.current = false;
    }
  }, [panel, syncingInteractions, active]);

  const changePanel = (next: Panel) => {
    if (syncingInteractions) return;
    const closingComments = panel === "comments" && next !== "comments";
    if (closingComments) restoreCommentsFocus.current = true;
    panelRef.current = next;
    const video = videoRef.current;
    if (next && !panel) {
      resumeAfterPanel.current = Boolean(video && !video.paused);
      video?.pause();
    }
    setPanel(next);
    if (closingComments && !interactionRevision) void refreshInteractions();
    if (!next && resumeAfterPanel.current) {
      resumeAfterPanel.current = false;
      window.requestAnimationFrame(() => {
        void play();
      });
    }
  };

  const togglePlayback = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (panel) {
      changePanel(null);
      return;
    }
    const video = videoRef.current;
    if (video?.paused) void commandsRef.current?.play();
    else commandsRef.current?.pause();
  };

  const seekFromPointer = (input: HTMLInputElement, clientX: number) => {
    const bounds = input.getBoundingClientRect();
    if (!duration || !bounds.width) return;
    const ratio = Math.min(1, Math.max(0, (clientX - bounds.left) / bounds.width));
    const next = ratio * duration;
    if (videoRef.current) videoRef.current.currentTime = next;
    setTime(next);
  };

  const navigate = () => onNavigate(videoRef.current?.currentTime ?? time);
  const author = (
    <ContentVideoAuthor
      author={item.author}
      onClose={navigate}
      distributionExposureId={item.distribution_exposure_id}
    />
  );
  return (
    <fieldset
      className={styles.stage}
      data-reels-active={active ? "true" : undefined}
      data-reels-reading-open={panel ? "true" : undefined}
      aria-label="Vídeo atual"
      onClickCapture={(event) => {
        if ((event.target as HTMLElement).closest("a[href]") && !canLeave()) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && panel) {
          event.preventDefault();
          event.stopPropagation();
          changePanel(null);
          return;
        }
        if (
          event.defaultPrevented ||
          (event.target as HTMLElement).closest("input,textarea,select,[contenteditable]") ||
          composerState.busy ||
          panel ||
          syncingInteractions
        )
          return;
        if (event.key === "ArrowDown") {
          event.preventDefault();
          onNext();
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          onPrevious();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          requestClose();
        }
      }}
      onTouchStart={(event) => {
        suppressClick.current = false;
        if (
          panel ||
          composerState.busy ||
          syncingInteractions ||
          (event.target as HTMLElement).closest(
            "button:not([data-lectum-video-surface]),a,input,textarea,[contenteditable],[data-reels-reading],[data-content-video-inline-composer]",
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
        if (!start || !point || panel || syncingInteractions) return;
        const dy = point.clientY - start.y;
        if (Math.abs(dy) < 8 || Math.abs(dy) <= Math.abs(point.clientX - start.x)) return;
        suppressClick.current = true;
      }}
      onTouchCancel={() => {
        if (!touch.current) return;
        touch.current = null;
        suppressClick.current = true;
      }}
    >
      <div className={controls.videoViewport} data-lectum-caption-scope>
        <ContentVideoPlayer
          active={active && !unavailable}
          mediaKey={item.id}
          className={styles.player}
          onContentClick={togglePlayback}
          onVideoElementReady={ready}
          src={resolvePublicMediaUrl(item.media_url) ?? item.media_url}
          title={item.title || "Vídeo de conteúdo"}
          videoProps={{
            loop: false,
            onEnded: (event) => {
              if (
                event.currentTarget.ended &&
                activeRef.current &&
                !panelRef.current &&
                !seekingRef.current &&
                !composerBusyRef.current &&
                !createPostOpenRef.current &&
                !syncingInteractions
              )
                onNext();
            },
            muted,
            onLoadedMetadata: (event) => {
              const video = event.currentTarget;
              if (initialTime > 0 && initialTime < video.duration) video.currentTime = initialTime;
              setDuration(Number.isFinite(video.duration) ? video.duration : 0);
              void play();
            },
            onTimeUpdate: (event) => setTime(event.currentTarget.currentTime),
            onCanPlay: (event) => {
              if (event.currentTarget.paused) void play();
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
        {panel === "parent" || panel === "caption" ? (
          <div className={styles.readingShade} data-panel={panel} aria-hidden="true" />
        ) : null}
        <ContentVideoHeader
          preferenceContext={{
            professionalId: item.author.role === "psicologo" ? item.author.id : undefined,
            communityId: item.community.id,
          }}
          preferencesOpen={active && panel === "preferences"}
          onPreferencesChange={(open) => changePanel(open ? "preferences" : null)}
          backRef={active ? closeRef : undefined}
          disabled={composerState.submitting}
          contextAvailable={Boolean(item.responding_to)}
          contextOpen={panel === "parent"}
          contextChanged={active && changedDiscussion}
          onBack={requestClose}
          onToggleContext={() => changePanel(panel === "parent" ? null : "parent")}
          onCreate={() => {
            if (!canLeave()) return;
            videoRef.current?.pause();
            onCreatePost();
          }}
        />
        {!panel && paused ? (
          <button
            className={styles.center}
            aria-label="Reproduzir vídeo"
            onClick={togglePlayback}
            type="button"
          >
            <Play aria-hidden />
          </button>
        ) : null}
        {!panel && !paused && muted ? (
          <button
            className={styles.center}
            aria-label="Ativar som do vídeo"
            onClick={() => {
              setVideoSoundEnabledByUser(true);
            }}
            type="button"
          >
            <VolumeX aria-hidden />
          </button>
        ) : null}
        {!panel ? (
          <>
            <div className={styles.rail} data-reels-overlay>
              <button
                className={styles.action}
                aria-label="Marcar como útil"
                aria-pressed={vote === 1}
                disabled={voteMutation.isPending || syncingInteractions || unavailable}
                type="button"
                onClick={() => {
                  setActionError(false);
                  if (!conversion.isAuthenticated) {
                    conversion.requestConversion("trigger_voto", {
                      intent: {
                        type: item.reply_id ? "vote_reply" : "vote_post",
                        payload: {
                          postId: item.post_id,
                          ...(item.reply_id ? { replyId: item.reply_id } : {}),
                          value: 1,
                        },
                      },
                    });
                    return;
                  }
                  const confirmAction = prepareDistributionVideoAction(
                    item.distribution_exposure_id,
                    "useful",
                  );
                  voteMutation.mutate(
                    { value: 1, ...(item.reply_id ? { replyId: item.reply_id } : {}) },
                    {
                      onSuccess: (data) => {
                        void confirmAction(data.value === 1);
                        onInteraction({
                          current_user_vote: data.value,
                          upvotes_count: data.upvotes_count,
                        });
                      },
                      onError: () => setActionError(true),
                    },
                  );
                }}
              >
                <ArrowUp aria-hidden strokeWidth={vote === 1 ? 3.2 : 2} />
                <span>{upvotes}</span>
              </button>
              <button
                className={styles.action}
                aria-label="Abrir comentários"
                ref={commentsButton}
                disabled={syncingInteractions || unavailable}
                type="button"
                onClick={() => changePanel("comments")}
              >
                <MessageCircle aria-hidden />
                <span>{item.descendants_count ?? item.replies_count}</span>
              </button>
              <button
                className={styles.action}
                aria-label={saved ? "Remover dos salvos" : "Salvar vídeo"}
                aria-pressed={saved}
                disabled={
                  postSave.isPending || replySave.isPending || syncingInteractions || unavailable
                }
                type="button"
                onClick={() => {
                  setActionError(false);
                  if (!conversion.isAuthenticated) {
                    conversion.requestConversion("trigger_salvar", {
                      intent: {
                        type: item.reply_id ? "save_reply" : "save_post",
                        payload: {
                          postId: item.post_id,
                          ...(item.reply_id ? { replyId: item.reply_id } : {}),
                        },
                      },
                    });
                    return;
                  }
                  const mutation = item.reply_id ? replySave : postSave;
                  const confirmAction = prepareDistributionVideoAction(
                    item.distribution_exposure_id,
                    "save",
                  );
                  mutation.mutate(saved, {
                    onSuccess: (data) => {
                      void confirmAction(data.saved === true);
                      onInteraction({ saved: data.saved });
                    },
                    onError: () => setActionError(true),
                  });
                }}
              >
                <Bookmark fill={saved ? "currentColor" : "none"} aria-hidden />
              </button>
              <button
                className={styles.action}
                aria-label="Compartilhar vídeo"
                disabled={isSharing}
                type="button"
                onClick={() => {
                  videoRef.current?.pause();
                  void shareLectumTarget({
                    distributionExposureId: item.distribution_exposure_id,
                    kind: "link",
                    postId: item.post_id,
                    replyId: item.reply_id,
                    shareUrl: `${window.location.origin}${contentVideoShareHref({
                      communitySlug: item.community.slug,
                      postId: item.post_id,
                      replyId: item.reply_id,
                      videoId: item.id,
                    })}`,
                    title: `${getCommunityAuthorDisplayName(item.author)} na Lectum`,
                    text: null,
                  });
                }}
              >
                <Share2 aria-hidden />
              </button>
              {item.author.whatsapp_url ? (
                <PsychologistWhatsAppRedirectButton
                  className={styles.contact}
                  aria-label={`Fale com ${getCommunityAuthorDisplayName(item.author)} pelo WhatsApp`}
                  psychologist={toCommunityWhatsAppIdentity(item.author)}
                  trackingContext={{
                    distributionExposureId: item.distribution_exposure_id,
                    pageKind: "community_post",
                    path: href,
                    targetId: item.reply_id ?? item.post_id,
                    targetType: item.reply_id ? "post_reply" : "post",
                  }}
                  onClick={() => videoRef.current?.pause()}
                >
                  <span className={styles.contactGlyph}>
                    <WhatsAppIcon aria-hidden />
                  </span>
                </PsychologistWhatsAppRedirectButton>
              ) : null}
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
                  onClick={() => changePanel("caption")}
                  type="button"
                >
                  <span>{item.content}</span>
                  <b>mais</b>
                </button>
              ) : null}
            </div>
          </>
        ) : null}
        {panel === "parent" && item.responding_to ? (
          <div className={`${styles.reading} ${styles.parent}`} data-reels-reading>
            <ReadingText>
              <div className={styles.community}>
                {item.community.name} ·{" "}
                {item.responding_to.id === item.post_id
                  ? "Post original"
                  : "Comentário nesta discussão"}
              </div>
              {item.responding_to.title ? <h2>{item.responding_to.title}</h2> : null}
              {item.responding_to.content}
            </ReadingText>
            <Link className={styles.discussionLink} href={href} onNavigate={navigate}>
              Ver discussão completa
            </Link>
          </div>
        ) : null}
        {panel === "caption" ? (
          <div
            className={`${styles.reading} ${styles.expandedCaption}`}
            data-reels-reading
            data-lectum-video-bottom-overlay="true"
          >
            <div className={styles.readingHeading}>
              <div>{author}</div>
              <button className={styles.collapse} onClick={() => changePanel(null)} type="button">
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
              event.preventDefault();
              if (!event.isPrimary || event.button !== 0) return;
              seekPointer.current = event.pointerId;
              event.currentTarget.setPointerCapture(event.pointerId);
              seekingRef.current = true;
              setSeeking(true);
              onSeekingChange(true);
              resumeAfterSeek.current = Boolean(videoRef.current && !videoRef.current.paused);
              videoRef.current?.pause();
              seekFromPointer(event.currentTarget, event.clientX);
            }}
            onPointerMove={(event) => {
              if (seekPointer.current !== event.pointerId || !seekingRef.current) return;
              event.stopPropagation();
              event.preventDefault();
              seekFromPointer(event.currentTarget, event.clientX);
            }}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (videoRef.current) videoRef.current.currentTime = next;
              setTime(next);
            }}
            onPointerUp={(event) => {
              if (seekPointer.current !== event.pointerId || !seekingRef.current) return;
              event.stopPropagation();
              event.preventDefault();
              seekFromPointer(event.currentTarget, event.clientX);
              if (event.currentTarget.hasPointerCapture(event.pointerId))
                event.currentTarget.releasePointerCapture(event.pointerId);
              seekingRef.current = false;
              seekPointer.current = null;
              setSeeking(false);
              onSeekingChange(false);
              if (resumeAfterSeek.current) void play();
              resumeAfterSeek.current = false;
            }}
            onPointerCancel={(event) => {
              event.stopPropagation();
              if (seekPointer.current !== event.pointerId || !seekingRef.current) return;
              seekingRef.current = false;
              seekPointer.current = null;
              setSeeking(false);
              onSeekingChange(false);
              if (resumeAfterSeek.current) void play();
              resumeAfterSeek.current = false;
            }}
            onWheel={(event) => event.stopPropagation()}
          />
        </div>
        {interactionSync !== "idle" ? (
          <ContentVideoInteractionStatus
            state={interactionSync}
            className={styles.status}
            onRetry={() => void refreshInteractions()}
          />
        ) : actionError ? (
          <p role="alert" className={styles.status}>
            Não foi possível atualizar. Tente novamente.
          </p>
        ) : null}
      </div>
      <div
        className={controls.composerSlot}
        inert={Boolean(panel) || createPostOpen || unavailable}
      >
        <ContentVideoInlineComposer
          item={item}
          active={active && !unavailable}
          onBusyChange={onComposerBusyChange}
          onStateChange={setComposerState}
          onSubmitted={refreshAfterSubmit}
        />
      </div>
      <ContentVideoCommentsSheet
        postId={item.post_id}
        communitySlug={item.community.slug}
        replyId={item.reply_id ?? undefined}
        open={panel === "comments"}
        onClose={() => changePanel(null)}
      />
    </fieldset>
  );
};
