"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useState,
} from "react";
import { useSavePost, useVotePost } from "@/api/callers/posts";
import type { CommunityPost } from "@/api/generator/types/community";
import { recordDistributionProfileEntry } from "@/components/analytics/distribution-contact-binding";
import { prepareDistributionVideoAction } from "@/components/analytics/distribution-video-action-binding";
import {
  CommunityActionBar,
  type CommunityActionBarProps,
} from "@/components/community/community-action-bar";
import {
  CommunityMediaBlock,
  type CommunityMediaOverlayAction,
} from "@/components/community/community-media-frame";
import {
  CommunityWhatsAppCta,
  toCommunityWhatsAppIdentity,
} from "@/components/community/community-whatsapp-cta";
import { ContentVideoPost } from "@/components/community/content-video-context";
import { FeedFavoriteButton } from "@/components/community/feed-favorite-button";
import { InlineExpandableText } from "@/components/community/inline-expandable-text";
import { MentorAuthorMeta } from "@/components/community/mentor-author-meta";
import { MoreProfessionalReplies } from "@/components/community/more-professional-replies";
import { PostMediaCarousel } from "@/components/community/post-media-carousel";
import { PostMutedBadge } from "@/components/community/post-muted-badge";
import { PostOwnerActionMenu } from "@/components/community/post-owner-action-menu";
import {
  canShowSocialVideoPreviewAction,
  createSocialVideoPreviewOverlayAction,
} from "@/components/community/social-video-preview-action";
import { useInteractionSnapshot } from "@/components/community/use-interaction-snapshot";
import { usePendingPostSave } from "@/components/community/use-pending-post-save";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";
import { CaptionOverflowMenu } from "@/components/video-captions/transcript";
import { useAppSelector } from "@/hooks/redux";
import { useLectumShareDownloadDialog } from "@/hooks/use-lectum-share-download-dialog";
import {
  formatCommunityPostTime as formatPostTimeLabel,
  getCommunityAuthorDisplayName,
  getOriginalPostAuthorDisplayName,
} from "@/utils/community-display";
import { featuredDiscussionHref } from "@/utils/featured-discussion";
import {
  createLectumSharePostVideoDownloadTarget,
  createLectumShareVideoDownloadTarget,
} from "@/utils/lectum-share-target";
import {
  isCommunityPostDetailNavigationTarget,
  rememberCommunityFeedScrollPosition,
} from "../hooks/use-community-feed-scroll-restoration";
import {
  communityPostDetailHref,
  isPostCardInteractiveTarget,
  resolveVoteSnapshot,
  type SaveSnapshot,
  type VoteSnapshot,
} from "../modules/feed-support";
import { AuthorAvatar, AuthorIdentityLine } from "./feed-controls";

export { InfinitePostLoader } from "./infinite-post-loader";

export const PostMedia = ({
  enableFeedAutoplay = false,
  footer,
  overlayAction,
  post,
}: {
  enableFeedAutoplay?: boolean;
  footer?: ReactNode;
  overlayAction?: CommunityMediaOverlayAction;
  post: CommunityPost;
}) => {
  const imageMediaItems = (post.media_items ?? []).filter((item) => item.media_type === "image");
  const shouldShowCarousel = imageMediaItems.length > 1;

  if (shouldShowCarousel) {
    return (
      <PostMediaCarousel
        alt={post.title}
        footer={footer}
        frameVariant="post"
        items={imageMediaItems}
      />
    );
  }

  const singleMediaItem = imageMediaItems.length === 1 ? imageMediaItems[0] : null;
  const displayMediaUrl = singleMediaItem?.media_url ?? post.media_url;
  const displayMediaType = singleMediaItem?.media_type ?? post.media_type;
  const displayThumbnailUrl = singleMediaItem?.thumbnail_url ?? post.thumbnail_url;
  return (
    <CommunityMediaBlock
      alt={post.title}
      analyticsTarget={
        displayMediaType === "video"
          ? {
              targetId: post.id,
              targetType: "post",
              distributionExposureId: post.distribution_exposure_id,
            }
          : undefined
      }
      enableFeedAutoplay={enableFeedAutoplay}
      footer={footer}
      mediaType={displayMediaType}
      mediaUrl={displayMediaUrl}
      overlayAction={overlayAction}
      thumbnailUrl={displayThumbnailUrl}
      variant="post"
    />
  );
};

export const ProfessionalReplyMedia = ({
  enableFeedAutoplay = false,
  footer,
  overlayAction,
  reply,
}: {
  enableFeedAutoplay?: boolean;
  footer?: ReactNode;
  overlayAction?: CommunityMediaOverlayAction;
  reply: NonNullable<CommunityPost["highlighted_professional_reply"]>;
}) => {
  if (!reply.media_url) return null;

  return (
    <CommunityMediaBlock
      alt="Mídia da resposta profissional"
      className={reply.media_type === "video" ? "md:max-w-[300px]" : undefined}
      analyticsTarget={
        reply.media_type === "video"
          ? {
              targetId: reply.id,
              targetType: "reply",
              distributionExposureId: reply.distribution_exposure_id,
            }
          : undefined
      }
      enableFeedAutoplay={enableFeedAutoplay}
      footer={footer}
      mediaType={reply.media_type}
      mediaUrl={reply.media_url}
      overlayAction={overlayAction}
      roundedClassName="rounded-[18px]"
      thumbnailUrl={reply.thumbnail_url}
      variant="reply"
    />
  );
};

export const ProfessionalReplyPreview = ({
  enableFeedAutoplay = false,
  overlayAction,
  post,
}: {
  enableFeedAutoplay?: boolean;
  overlayAction?: CommunityMediaOverlayAction;
  post: CommunityPost;
}) => {
  const reply = post.highlighted_professional_reply;
  const [replyExpanded, setReplyExpanded] = useState(false);
  const postHref = reply?.distribution_exposure_id
    ? featuredDiscussionHref(communityPostDetailHref(post), reply)
    : communityPostDetailHref(post);
  const isPatientAuthoredPost = post.author.role === "paciente";

  if (!reply || (!isPatientAuthoredPost && !reply.distribution_exposure_id)) return null;

  const profileHref = `/psicologos/${reply.author.id}`;
  const handleProfileNavigationClick = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    event.stopPropagation();

    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    recordDistributionProfileEntry(reply.author.id, reply.distribution_exposure_id);
    rememberCommunityFeedScrollPosition(post.id);
  };
  const replyWhatsappCta = reply.author.whatsapp_url ? (
    <CommunityWhatsAppCta
      attached={Boolean(reply.media_url)}
      psychologist={toCommunityWhatsAppIdentity(reply.author)}
      stopPropagation
      trackingContext={{
        pageKind: "community_post",
        path: postHref,
        targetId: reply.id,
        targetType: "post_reply",
        distributionExposureId: reply.distribution_exposure_id,
      }}
    />
  ) : null;

  return (
    <div
      className="relative -mx-2 grid min-w-0 cursor-pointer rounded-2xl bg-surface-muted px-2 py-3 ring-1 ring-border ring-inset dark:bg-primary/5"
      data-feed-professional-reply
    >
      <Link
        aria-label={`Abrir post ${post.title}`}
        className="absolute inset-0 z-0 cursor-pointer rounded-2xl"
        href={postHref}
      />
      <div className="pointer-events-none relative z-10 min-w-0">
        <p className="mb-3 text-[11px] font-semibold tracking-normal text-muted">
          Resposta profissional
        </p>
        <div className="flex min-w-0 items-start gap-3" data-feed-reply-author>
          <AuthorAvatar
            author={reply.author}
            href={profileHref}
            onClick={handleProfileNavigationClick}
          />
          <div className="grid min-w-0 flex-1 gap-0.5">
            <AuthorIdentityLine
              action={
                <>
                  <FeedFavoriteButton
                    author={reply.author}
                    distributionExposureId={reply.distribution_exposure_id}
                  />
                  <CaptionOverflowMenu
                    reference={reply.media_url}
                    authorId={reply.author.id}
                    preferenceContext={{
                      professionalId: reply.author.id,
                      communityId: post.community.id,
                    }}
                  />
                </>
              }
              href={profileHref}
              name={getCommunityAuthorDisplayName(reply.author)}
              onClick={handleProfileNavigationClick}
              verified={reply.author.verified}
            />
            <Link
              className="pointer-events-auto min-w-0 cursor-pointer text-[11px] font-semibold leading-tight text-muted"
              href={profileHref}
              onClick={handleProfileNavigationClick}
            >
              <MentorAuthorMeta
                authorId={reply.author.role === "psicologo" ? reply.author.id : undefined}
                community={post.community}
                badge={reply.author.featured_badge ?? post.featured_badge}
                typeLabel={reply.author.type_label}
                date={formatPostTimeLabel(reply.created_at, reply.edited_at)}
              >
                {reply.author.type_label} <span aria-hidden="true">•</span>{" "}
                <time dateTime={reply.created_at}>
                  {formatPostTimeLabel(reply.created_at, reply.edited_at)}
                </time>
              </MentorAuthorMeta>
            </Link>
          </div>
        </div>
        <div className="mt-2">
          <InlineExpandableText
            className="text-sm leading-6 text-muted dark:text-muted"
            expanded={replyExpanded}
            onToggle={(event) => {
              event.stopPropagation();
              setReplyExpanded((current) => !current);
            }}
            text={reply.content}
          />
        </div>
        {reply.media_url ? (
          <div className="pointer-events-auto mt-3">
            <ProfessionalReplyMedia
              enableFeedAutoplay={enableFeedAutoplay}
              footer={replyWhatsappCta}
              overlayAction={overlayAction}
              reply={reply}
            />
          </div>
        ) : replyWhatsappCta ? (
          <div className="pointer-events-auto mt-3 flex justify-end">{replyWhatsappCta}</div>
        ) : null}
      </div>
    </div>
  );
};

export const PostCard = (props: Parameters<typeof PostCardContent>[0]) => (
  <ContentVideoPost postId={props.post.id}>
    <PostCardContent {...props} />
  </ContentVideoPost>
);

const PostCardContent = ({
  authorActions,
  onOpen,
  onShare,
  post,
  replyTipTarget = false,
  saveActionOverride,
  showCommunityHeader = true,
}: {
  authorActions?: ReactNode;
  onOpen?: () => void;
  onShare: (post: CommunityPost) => void;
  post: CommunityPost;
  replyTipTarget?: boolean;
  saveActionOverride?: CommunityActionBarProps["save"];
  showCommunityHeader?: boolean;
}) => {
  const router = useRouter();
  const currentUser = useAppSelector((state) => state.user);
  const { isDownloadingShareVideo, lectumDownloadDialog, openLectumDownloadDialog } =
    useLectumShareDownloadDialog();
  const isPsychologistPost = post.author.role === "psicologo";
  const isAnonymousPatient = !isPsychologistPost && post.anonymous;
  const interactionScope = `${currentUser?.id ?? "guest"}:${post.id}`;
  const { snapshot: voteSnapshot, begin: beginVote } = useInteractionSnapshot<VoteSnapshot>(
    interactionScope,
    {
      currentVote: post.current_user_vote,
      downvotes: post.downvotes_count,
      postId: post.id,
      upvotes: post.upvotes_count,
    },
  );
  const { snapshot: saveSnapshot, begin: beginSave } = useInteractionSnapshot<SaveSnapshot>(
    interactionScope,
    {
      saved: post.saved,
      saves: post.saves_count,
    },
  );
  const voteMutation = useVotePost(post.id);
  const saveMutation = useSavePost(post.id);
  const conversion = useProgressiveConversion();
  const highlightedReply = post.highlighted_professional_reply;
  const selectedResponse = Boolean(highlightedReply?.distribution_exposure_id);
  const postDetailHref =
    selectedResponse && highlightedReply
      ? featuredDiscussionHref(communityPostDetailHref(post), highlightedReply)
      : communityPostDetailHref(post);
  const hasPostMedia = Boolean(post.media_url || (post.media_items ?? []).length > 0);
  const hasVideoContact = post.media_type === "video" && Boolean(post.media_url);
  const psychologistProfileHref = isPsychologistPost ? `/psicologos/${post.author.id}` : undefined;
  const authorWhatsappCta =
    isPsychologistPost && post.author.whatsapp_url ? (
      <CommunityWhatsAppCta
        attached={hasVideoContact}
        psychologist={toCommunityWhatsAppIdentity(post.author)}
        stopPropagation
        trackingContext={{
          pageKind: "community_post",
          path: postDetailHref,
          targetId: post.id,
          targetType: "community_post",
          distributionExposureId: post.distribution_exposure_id,
        }}
      />
    ) : null;
  const rememberPostNavigation = useCallback(() => {
    rememberCommunityFeedScrollPosition(post.id);
    onOpen?.();
  }, [onOpen, post.id]);
  const postSocialTarget = canShowSocialVideoPreviewAction({
    author: post.author,
    currentUser,
    mediaType: post.media_type,
    mediaUrl: post.media_url,
  })
    ? createLectumSharePostVideoDownloadTarget(post, { relativeUrl: postDetailHref })
    : null;
  const postOverlayAction = createSocialVideoPreviewOverlayAction({
    disabled: isDownloadingShareVideo,
    onOpen: openLectumDownloadDialog,
    target: postSocialTarget,
  });
  const highlightedReplyHref = highlightedReply
    ? featuredDiscussionHref(communityPostDetailHref(post), highlightedReply)
    : postDetailHref;
  const highlightedReplySocialTarget =
    highlightedReply &&
    canShowSocialVideoPreviewAction({
      author: highlightedReply.author,
      currentUser,
      mediaType: highlightedReply.media_type,
      mediaUrl: highlightedReply.media_url,
    })
      ? createLectumShareVideoDownloadTarget(post, highlightedReply, {
          parentContent: highlightedReply.parent_content,
          relativeUrl: highlightedReplyHref,
        })
      : null;
  const highlightedReplyOverlayAction = createSocialVideoPreviewOverlayAction({
    disabled: isDownloadingShareVideo,
    onOpen: openLectumDownloadDialog,
    target: highlightedReplySocialTarget,
  });

  const handleVote = (value: 1 | -1) => {
    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_voto", {
        intent: {
          payload: {
            postId: post.id,
            value,
          },
          type: "vote_post",
        },
      });
      return;
    }

    const optimisticSnapshot = resolveVoteSnapshot(voteSnapshot, value);
    const operation = beginVote(optimisticSnapshot);
    const confirmAction = prepareDistributionVideoAction(post.distribution_exposure_id, "useful");
    voteMutation.mutate(
      { value },
      {
        onError: operation.onError,
        onSuccess: (data) => {
          if (data.target_type !== "post" || data.post_id !== post.id || data.reply_id !== null) {
            operation.onError();
            return;
          }

          operation.onSuccess({
            currentVote: data.value,
            downvotes: data.downvotes_count ?? optimisticSnapshot.downvotes,
            postId: post.id,
            upvotes: data.upvotes_count,
          });
          void confirmAction(data.value === 1);
        },
      },
    );
  };

  const handleToggleSave = useCallback(() => {
    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_salvar", {
        intent: {
          payload: {
            postId: post.id,
          },
          type: "save_post",
        },
      });
      return;
    }

    const previousSnapshot = saveSnapshot;
    const nextSaved = !previousSnapshot.saved;
    const optimisticSnapshot = {
      saved: nextSaved,
      saves: Math.max(0, previousSnapshot.saves + (nextSaved ? 1 : -1)),
    };
    const operation = beginSave(optimisticSnapshot);
    const confirmAction = prepareDistributionVideoAction(post.distribution_exposure_id, "save");
    saveMutation.mutate(previousSnapshot.saved, {
      onError: operation.onError,
      onSuccess: (data) => {
        if (data.target_type !== "post" || data.post_id !== post.id || data.reply_id !== null) {
          operation.onError();
          return;
        }
        operation.onSuccess({
          saved: data.saved,
          saves: data.saves_count ?? optimisticSnapshot.saves,
        });
        void confirmAction(data.saved === true);
      },
    });
  }, [beginSave, conversion, post.id, post.distribution_exposure_id, saveMutation, saveSnapshot]);

  usePendingPostSave(post.id, saveSnapshot.saved, handleToggleSave);
  const handlePostNavigationCapture = (event: ReactMouseEvent<HTMLElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !isCommunityPostDetailNavigationTarget(event.target, postDetailHref)
    ) {
      return;
    }

    rememberPostNavigation();
  };
  const handleProfileNavigationCapture = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    recordDistributionProfileEntry(post.author.id, post.distribution_exposure_id);
    rememberPostNavigation();
  };
  const handleCardClick = (event: ReactMouseEvent<HTMLElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      isPostCardInteractiveTarget(event.target)
    ) {
      return;
    }

    rememberPostNavigation();
    router.push(postDetailHref);
  };
  const handleCardKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.defaultPrevented || isPostCardInteractiveTarget(event.target)) return;
    if (event.key !== "Enter" && event.key !== " ") return;

    event.preventDefault();
    rememberPostNavigation();
    router.push(postDetailHref);
  };
  const mediaBeforeActions = isPsychologistPost && hasPostMedia;
  const mediaContent = (
    <div className="mt-4 grid gap-3">
      {!selectedResponse ? (
        <PostMedia
          enableFeedAutoplay
          footer={hasVideoContact ? authorWhatsappCta : undefined}
          overlayAction={postOverlayAction}
          post={post}
        />
      ) : null}
      <ProfessionalReplyPreview
        enableFeedAutoplay
        overlayAction={highlightedReplyOverlayAction}
        post={post}
      />
      <MoreProfessionalReplies href={postDetailHref} post={post} />
    </div>
  );

  return (
    <article
      className="min-w-0 cursor-pointer overflow-hidden rounded-[22px] border border-border bg-surface p-4 shadow-lectum-soft transition hover:border-primary/20 hover:bg-primary-soft/20 dark:border-border dark:bg-surface"
      data-community-feed-post-id={post.id}
      onClick={handleCardClick}
      onClickCapture={handlePostNavigationCapture}
      onKeyDown={handleCardKeyDown}
    >
      <div data-psychologist-tip-target={replyTipTarget ? "community-reply-post" : undefined}>
        <div className="mb-3 flex items-start gap-3" data-feed-post-author>
          <AuthorAvatar
            anonymous={isAnonymousPatient}
            author={post.author}
            href={psychologistProfileHref}
            onClick={psychologistProfileHref ? handleProfileNavigationCapture : undefined}
          />
          <div className="grid min-w-0 flex-1 gap-0.5">
            <AuthorIdentityLine
              action={
                isPsychologistPost ? (
                  <FeedFavoriteButton
                    author={post.author}
                    distributionExposureId={post.distribution_exposure_id}
                  />
                ) : undefined
              }
              community={showCommunityHeader ? post.community : undefined}
              href={psychologistProfileHref}
              name={getOriginalPostAuthorDisplayName(post.author, isAnonymousPatient)}
              onClick={psychologistProfileHref ? handleProfileNavigationCapture : undefined}
              verified={post.author.verified}
            />
            {psychologistProfileHref ? (
              <Link
                className="w-fit cursor-pointer text-[11px] font-semibold leading-tight text-muted no-underline transition hover:text-muted hover:no-underline"
                href={psychologistProfileHref}
                onClick={handleProfileNavigationCapture}
              >
                <MentorAuthorMeta
                  authorId={post.author.role === "psicologo" ? post.author.id : undefined}
                  community={post.community}
                  badge={post.author.featured_badge ?? post.featured_badge}
                  typeLabel={post.author.type_label}
                  date={formatPostTimeLabel(post.created_at, post.edited_at)}
                >
                  {post.author.type_label} <span aria-hidden="true">&bull;</span>{" "}
                  {formatPostTimeLabel(post.created_at, post.edited_at)}
                </MentorAuthorMeta>
              </Link>
            ) : (
              <p className="text-[11px] font-semibold leading-tight text-muted">
                {formatPostTimeLabel(post.created_at, post.edited_at)}
              </p>
            )}
          </div>
          {authorActions ??
            (currentUser?.role === "psicologo" && currentUser.id === post.author.id ? (
              <PostOwnerActionMenu post={post} />
            ) : (
              <CaptionOverflowMenu
                preferenceContext={{
                  communityId: post.community.id,
                  professionalId: post.author.role === "psicologo" ? post.author.id : undefined,
                }}
                reference={
                  post.media_items?.find((item) => item.media_type === "video")?.media_url ??
                  (post.media_type === "video" ? post.media_url : null)
                }
              />
            ))}
          {post.muted_by_current_user ? (
            <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
              <PostMutedBadge />
            </div>
          ) : null}
        </div>

        <div className="grid gap-2">
          <Link
            className="cursor-pointer text-[1.32rem] font-black leading-[1.18] tracking-[-0.02em] text-foreground dark:text-foreground"
            href={postDetailHref}
          >
            {post.title}
          </Link>
          <InlineExpandableText
            className="text-sm leading-6 text-muted dark:text-muted"
            expanded={false}
            href={postDetailHref}
            text={post.content}
          />
        </div>
      </div>

      {mediaBeforeActions ? mediaContent : null}
      <CommunityActionBar
        className="mt-4 max-[380px]:flex-wrap max-[380px]:gap-y-1.5 max-[380px]:overflow-visible max-[380px]:[&>div:first-child]:flex-none"
        comments={{
          count: post.replies_count,
          href: postDetailHref,
          label: "Comentar no post",
        }}
        beforeSaveSlot={hasVideoContact ? null : authorWhatsappCta}
        currentVote={voteSnapshot.currentVote}
        disabled={voteMutation.isPending}
        onVote={handleVote}
        save={{
          active: saveSnapshot.saved,
          disabled: saveMutation.isPending,
          label: saveSnapshot.saved ? "Remover dos salvos" : "Salvar post",
          onClick: handleToggleSave,
          ...saveActionOverride,
        }}
        share={{
          label: `Compartilhar post: ${post.title}`,
          onClick: () => onShare(post),
        }}
        upvotesCount={voteSnapshot.upvotes}
      />

      {mediaBeforeActions ? null : mediaContent}
      {lectumDownloadDialog}
    </article>
  );
};
