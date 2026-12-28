"use client";
import { Reply } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { useSavePost, useSaveReply, useVotePost } from "@/api/callers/posts";
import { useContentAttentionTracking } from "@/components/analytics/content-attention-tracker";
import { prepareDistributionVideoAction } from "@/components/analytics/distribution-video-action-binding";
import { CommunityActionBar } from "@/components/community/community-action-bar";
import { CommunityMediaBlock } from "@/components/community/community-media-frame";
import { PostCardContact } from "@/components/community/community-post-card-contact";
import { FeedFavoriteButton } from "@/components/community/feed-favorite-button";
import { InlineExpandableText } from "@/components/community/inline-expandable-text";
import { MentorAuthorMeta } from "@/components/community/mentor-author-meta";
import { OriginalPostCommunityLink } from "@/components/community/original-post-community-link";
import { PostMediaCarousel } from "@/components/community/post-media-carousel";
import { PostMutedBadge } from "@/components/community/post-muted-badge";
import { PostHeaderActionMenu } from "@/components/community/post-owner-action-menu";
import { ProfileReplyContext } from "@/components/community/profile-reply-context";
import {
  canShowSocialVideoPreviewAction,
  createReplySocialPreviewTarget,
  createSocialVideoPreviewOverlayAction,
} from "@/components/community/social-video-preview-action";
import { usePendingPostSave } from "@/components/community/use-pending-post-save";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";
import { VerifiedBadgeIcon } from "@/components/ui/verified-badge";
import { useAppSelector } from "@/hooks/redux";
import { useLectumShareDownloadDialog } from "@/hooks/use-lectum-share-download-dialog";
import { cn } from "@/lib/utils";
import {
  formatCommunityPostTime as formatPostTimeLabel,
  formatCommunityRelativeTime as formatRelativeTime,
  getCommunityAuthorDisplayName,
  getOriginalPostAuthorDisplayName,
} from "@/utils/community-display";
import {
  createLectumSharePostVideoDownloadTarget,
  createLectumShareVideoDownloadTarget,
} from "@/utils/lectum-share-target";
import { AuthorAvatar, postProfileNavigation } from "./community-post-card-author";
import { PostProfessionalReplies, replySurfaceClass } from "./community-post-card-reply-preview";
import {
  type CommunityPostCardProps,
  createPostCardNavigation,
  type PostCardSaveSnapshot,
  type PostCardVoteSnapshot,
  type PostWithOptionalSortMetrics,
  type ProfileContributionPost,
  postAttentionTarget,
  postCardMediaAnalyticsTarget,
  postDetailHref,
  publicationInteractionData,
} from "./community-post-card-support";
import { ContentVideoPost } from "./content-video-context";
import { renderReplyTestimonialSlot } from "./post-testimonial-invitation";
export const CommunityPostCard = (props: CommunityPostCardProps) => (
  <ContentVideoPost postId={props.post.id} hideInlineContact={props.profilePublicationMode}>
    <CommunityPostCardContent {...props} />
  </ContentVideoPost>
);

const CommunityPostCardContent = ({
  actionBarBeforeSaveSlot,
  actionBarShowUpvoteText = true,
  actionBarVoteLabel = "Marcar como útil",
  actionBarVotePresentation = "cluster",
  authorHeaderExtra,
  communityContextTone = "default",
  communityHeaderIncludesTime = false,
  desktopPlainLinks = false,
  footerExtra,
  headerExtra,
  highlightedReplyAfterActions = false,
  hoverTone = "primary",
  interactiveActions = false,
  onShare,
  openPostOnCardClick = true,
  post,
  presentation = "default",
  profilePublicationMode = false,
  saveActionOverride,
  showAuthorHeader = true,
  showOwnerActions = true,
  showCommunityHeader = true,
  showHighlightedProfessionalReply = true,
  showProfessionalEngagementCounters = false,
  showWhatsappCta = true,
  statusBadge,
}: CommunityPostCardProps) => {
  const router = useRouter();
  const currentUser = useAppSelector((state) => state.user);
  const { isDownloadingShareVideo, lectumDownloadDialog, openLectumDownloadDialog } =
    useLectumShareDownloadDialog();
  const contributionType = (post as ProfileContributionPost).contribution_type;
  const primaryReply =
    profilePublicationMode && contributionType === "reply"
      ? post.highlighted_professional_reply
      : null;
  const displayAuthor = primaryReply?.author ?? post.author;
  const displayCreatedAt = primaryReply?.created_at ?? post.created_at;
  const displayEditedAt = primaryReply ? primaryReply.edited_at : post.edited_at;
  const displayTimeLabel = formatPostTimeLabel(displayCreatedAt, displayEditedAt);
  const displayRelativeTime = formatRelativeTime(displayCreatedAt);
  const displayWasEdited = Boolean(displayEditedAt);
  const displayTitle = primaryReply ? null : post.title;
  const displayContent = primaryReply?.content ?? post.content;
  const showDisplayText = !primaryReply || Boolean(displayContent.trim());
  const postImageMediaItems = primaryReply
    ? []
    : (post.media_items ?? []).filter((item) => item.media_type === "image");
  const singlePostMediaItem = postImageMediaItems.length === 1 ? postImageMediaItems[0] : null;
  const displayMediaType =
    primaryReply?.media_type ?? singlePostMediaItem?.media_type ?? post.media_type;
  const displayMediaUrl =
    primaryReply?.media_url ?? singlePostMediaItem?.media_url ?? post.media_url;
  const hasPostStyleReplyActions = Boolean(primaryReply && displayMediaType === "video");
  const hasCompactReplyActions = Boolean(primaryReply && !hasPostStyleReplyActions);
  const displayThumbnailUrl =
    primaryReply?.thumbnail_url ?? singlePostMediaItem?.thumbnail_url ?? post.thumbnail_url;
  const displayMediaAnalyticsTarget = postCardMediaAnalyticsTarget(
    displayMediaType,
    post,
    primaryReply,
  );
  const shouldShowPostCarousel = !primaryReply && postImageMediaItems.length > 1;
  const hasVideoContact = displayMediaType === "video" && Boolean(displayMediaUrl);
  const displayFeaturedBadge =
    primaryReply?.author.featured_badge ?? displayAuthor.featured_badge ?? post.featured_badge;
  const isOriginalPostByPatient = post.author.role === "paciente";
  const highlightedProfessionalReply =
    primaryReply || !showHighlightedProfessionalReply || !isOriginalPostByPatient
      ? null
      : post.highlighted_professional_reply;
  const isReplyContribution = contributionType === "reply";
  const compactProfilePostActions =
    profilePublicationMode && !isReplyContribution && !hasVideoContact;
  const focusedReplyId =
    profilePublicationMode && isReplyContribution ? (primaryReply?.id ?? undefined) : undefined;
  const communityContextLabel = isReplyContribution ? "Respondido em" : "Postado em";
  const usesMutedCommunityContext = communityContextTone === "muted";
  const hasSecondaryHeaderActions = Boolean(
    post.muted_by_current_user || statusBadge || headerExtra,
  );
  const shouldCompactProfileReplyMedia =
    profilePublicationMode && isReplyContribution && Boolean(primaryReply);
  const isFeedPresentation = presentation === "feed";
  const isPsychologistPost = displayAuthor.role === "psicologo";
  const isAnonymousPatient = !primaryReply && !isPsychologistPost && post.anonymous;
  const displayAuthorName = isReplyContribution
    ? getCommunityAuthorDisplayName(displayAuthor)
    : getOriginalPostAuthorDisplayName(displayAuthor, isAnonymousPatient);
  const hasCommunityIdentity =
    showCommunityHeader &&
    showAuthorHeader &&
    ((!isReplyContribution && !primaryReply) ||
      (profilePublicationMode && Boolean(primaryReply) && isPsychologistPost));
  const profileNavigation = postProfileNavigation(post, primaryReply);
  const setAttentionElement = useContentAttentionTracking(
    postAttentionTarget(isPsychologistPost, post.id, focusedReplyId),
  );
  const allowWhatsappCta = showWhatsappCta && !compactProfilePostActions;
  const authorWhatsappCta =
    allowWhatsappCta && isPsychologistPost && displayAuthor.whatsapp_url ? (
      <PostCardContact
        post={post}
        primaryReply={primaryReply}
        attached={hasVideoContact}
        compact={hasCompactReplyActions}
        focusedReplyId={focusedReplyId}
      />
    ) : null;
  const voteMutation = useVotePost(post.id);
  const savePostMutation = useSavePost(post.id);
  const saveReplyMutation = useSaveReply(post.id, primaryReply?.id ?? "");
  const saveMutation = primaryReply ? saveReplyMutation : savePostMutation;
  const interactionId = `${currentUser?.id ?? "guest"}:${post.id}:${primaryReply?.id ?? "post"}`;
  const interactionData = publicationInteractionData(post, primaryReply);
  const conversion = useProgressiveConversion();
  const [contentExpanded, setContentExpanded] = useState(false);
  const [voteOverride, setVoteOverride] = useState<PostCardVoteSnapshot | null>(null);
  const [saveOverride, setSaveOverride] = useState<PostCardSaveSnapshot | null>(null);
  const voteSnapshot =
    voteOverride?.postId === interactionId
      ? voteOverride
      : {
          currentVote: interactionData.currentVote,
          downvotes: interactionData.downvotes,
          upvotes: interactionData.upvotes,
        };
  const saveSnapshot =
    saveOverride?.postId === interactionId
      ? saveOverride
      : {
          saved: interactionData.saved,
          saves: interactionData.saves,
        };
  const handleVote = (value: 1 | -1) => {
    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_voto", {
        intent: {
          payload: {
            postId: post.id,
            ...(primaryReply ? { replyId: primaryReply.id } : {}),
            value,
          },
          type: primaryReply ? "vote_reply" : "vote_post",
        },
      });
      return;
    }

    const previousOverride = voteOverride;
    const nextVote = voteSnapshot.currentVote === value ? null : value;
    const upDelta = (nextVote === 1 ? 1 : 0) - (voteSnapshot.currentVote === 1 ? 1 : 0);
    const downDelta = (nextVote === -1 ? 1 : 0) - (voteSnapshot.currentVote === -1 ? 1 : 0);
    const optimisticSnapshot = {
      currentVote: nextVote,
      downvotes: Math.max(0, voteSnapshot.downvotes + downDelta),
      postId: interactionId,
      upvotes: Math.max(0, voteSnapshot.upvotes + upDelta),
    };

    setVoteOverride(optimisticSnapshot);
    const confirmAction = prepareDistributionVideoAction(
      (primaryReply ?? post).distribution_exposure_id,
      "useful",
    );
    voteMutation.mutate(
      { value, ...(primaryReply ? { replyId: primaryReply.id } : {}) },
      {
        onError: () => {
          setVoteOverride(previousOverride);
        },
        onSuccess: (data) => {
          if (data.target_type !== (primaryReply ? "reply" : "post")) return;
          void confirmAction(data.value === 1);

          setVoteOverride({
            currentVote: data.value,
            downvotes: Math.max(0, data.downvotes_count ?? optimisticSnapshot.downvotes),
            postId: interactionId,
            upvotes: data.upvotes_count,
          });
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
            ...(primaryReply ? { replyId: primaryReply.id } : {}),
          },
          type: primaryReply ? "save_reply" : "save_post",
        },
      });
      return;
    }

    const previousOverride = saveOverride;
    const nextSaved = !saveSnapshot.saved;
    const optimisticSnapshot = {
      postId: interactionId,
      saved: nextSaved,
      saves: Math.max(0, saveSnapshot.saves + (nextSaved ? 1 : -1)),
    };

    setSaveOverride(optimisticSnapshot);
    const confirmAction = prepareDistributionVideoAction(
      primaryReply ? primaryReply.distribution_exposure_id : post.distribution_exposure_id,
      "save",
    );
    saveMutation.mutate(saveSnapshot.saved, {
      onError: () => {
        setSaveOverride(previousOverride);
      },
      onSuccess: (data) => {
        void confirmAction(data.saved === true);
        setSaveOverride({
          postId: interactionId,
          saved: data.saved,
          saves: data.saves_count ?? optimisticSnapshot.saves,
        });
      },
    });
  }, [
    conversion,
    post.id,
    post.distribution_exposure_id,
    primaryReply,
    interactionId,
    saveMutation,
    saveOverride,
    saveSnapshot.saved,
    saveSnapshot.saves,
  ]);

  usePendingPostSave(post.id, saveSnapshot.saved, handleToggleSave, primaryReply?.id);
  const saveAction = saveActionOverride ?? {
    active: saveSnapshot.saved,
    count: saveSnapshot.saves,
    disabled: saveMutation.isPending,
    label: saveSnapshot.saved ? "Remover dos salvos" : "Salvar",
    onClick: interactiveActions ? handleToggleSave : undefined,
  };
  const shouldShowProfessionalEngagementCounters =
    showProfessionalEngagementCounters && isPsychologistPost;
  const shareCount = shouldShowProfessionalEngagementCounters
    ? ((post as PostWithOptionalSortMetrics).sort_metrics?.shares_count ?? 0)
    : undefined;
  const postHref = postDetailHref(post, focusedReplyId);
  const displayMediaSocialTarget = canShowSocialVideoPreviewAction({
    author: displayAuthor,
    currentUser,
    mediaType: displayMediaType,
    mediaUrl: displayMediaUrl,
  })
    ? primaryReply
      ? createLectumShareVideoDownloadTarget(post, primaryReply, {
          parentContent: primaryReply.parent_content,
          relativeUrl: postHref,
        })
      : createLectumSharePostVideoDownloadTarget(post, { relativeUrl: postHref })
    : null;
  const displayMediaOverlayAction = createSocialVideoPreviewOverlayAction({
    disabled: isDownloadingShareVideo,
    onOpen: openLectumDownloadDialog,
    target: displayMediaSocialTarget,
  });
  const highlightedReplyHref = highlightedProfessionalReply
    ? postDetailHref(post, highlightedProfessionalReply.id)
    : postHref;
  const highlightedReplySocialTarget = createReplySocialPreviewTarget(
    post,
    highlightedProfessionalReply,
    currentUser,
    highlightedReplyHref,
  );
  const highlightedReplyOverlayAction = createSocialVideoPreviewOverlayAction({
    disabled: isDownloadingShareVideo,
    onOpen: openLectumDownloadDialog,
    target: highlightedReplySocialTarget,
  });
  const { handleCardClick, handleCardKeyDown } = createPostCardNavigation(openPostOnCardClick, () =>
    router.push(postHref),
  );
  const professionalPreview = (
    <PostProfessionalReplies
      post={post}
      reply={highlightedProfessionalReply}
      overlayAction={highlightedReplyOverlayAction}
      postHref={postHref}
      presentation={isFeedPresentation ? "feed" : "default"}
      profilePublicationMode={profilePublicationMode}
      showWhatsappCta={showWhatsappCta}
      showMoreReplies={highlightedReplyAfterActions}
    />
  );

  return (
    <article
      className={cn(
        isFeedPresentation
          ? "w-full cursor-pointer overflow-hidden rounded-[22px] border border-border bg-surface p-4 shadow-lectum-soft transition hover:border-primary/20 hover:bg-primary-soft/20 dark:border-border dark:bg-surface"
          : "w-full overflow-hidden rounded-[22px] border border-border bg-surface p-4 shadow-[var(--lectum-shadow-soft)] transition",
        !isFeedPresentation &&
          (hoverTone === "primary"
            ? "hover:border-primary/20 hover:bg-primary-soft/20"
            : "hover:border-border/90 hover:bg-surface-muted/45"),
        openPostOnCardClick &&
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 md:cursor-pointer",
      )}
      onClick={handleCardClick}
      onKeyDown={handleCardKeyDown}
      ref={setAttentionElement}
      tabIndex={openPostOnCardClick ? -1 : undefined}
    >
      {showCommunityHeader && !hasCommunityIdentity ? (
        <div
          className={cn(
            "mb-3 flex min-w-0 items-center text-[11px] font-semibold",
            isFeedPresentation ? "gap-1 text-subtle" : "gap-2 tracking-[-0.01em] text-muted",
          )}
        >
          <div
            className={cn(
              "flex min-w-0 flex-1 items-center",
              isFeedPresentation ? "gap-1.5" : "gap-1",
            )}
          >
            {isReplyContribution ? (
              <Reply
                className={cn("h-3.5 w-3.5 shrink-0", usesMutedCommunityContext && "text-muted/80")}
                aria-hidden="true"
              />
            ) : null}
            <span className="shrink-0">{communityContextLabel}</span>
            <Link
              className={cn(
                isFeedPresentation
                  ? "block min-w-0 cursor-pointer truncate font-black text-muted"
                  : "block min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-black underline-offset-4 hover:text-primary hover:underline",
                !isFeedPresentation && !communityHeaderIncludesTime && "flex-1",
                !isFeedPresentation &&
                  (profilePublicationMode || usesMutedCommunityContext
                    ? "text-muted dark:text-muted"
                    : "text-foreground"),
                !isFeedPresentation &&
                  desktopPlainLinks &&
                  (profilePublicationMode || usesMutedCommunityContext
                    ? "md:no-underline md:hover:text-muted md:hover:no-underline dark:md:hover:text-muted"
                    : "md:no-underline md:hover:text-foreground md:hover:no-underline"),
              )}
              href={`/comunidades/${post.community.slug}`}
            >
              {post.community.name}
            </Link>
            {!isFeedPresentation && communityHeaderIncludesTime ? (
              <>
                <span className="shrink-0 text-muted" aria-hidden="true">
                  &bull;
                </span>
                <span className="shrink-0 text-muted">{displayTimeLabel}</span>
              </>
            ) : null}
          </div>
          {post.muted_by_current_user ? <PostMutedBadge className="shrink-0" /> : null}
          {statusBadge}
          {headerExtra}
        </div>
      ) : hasSecondaryHeaderActions ? (
        <div className="mb-3 flex items-center justify-end gap-2">
          {post.muted_by_current_user ? <PostMutedBadge /> : null}
          {statusBadge}
          {headerExtra}
        </div>
      ) : null}
      {showCommunityHeader && showAuthorHeader && !hasCommunityIdentity ? (
        <div className="mb-3 h-px w-full bg-surface-muted dark:bg-border/70" aria-hidden="true" />
      ) : null}
      {primaryReply ? (
        <ProfileReplyContext key={primaryReply.id} post={post} reply={primaryReply} />
      ) : null}
      <div
        className={primaryReply ? replySurfaceClass : "contents"}
        data-profile-reply-answer={primaryReply ? true : undefined}
      >
        {showAuthorHeader ? (
          <div
            className={cn(
              authorHeaderExtra || currentUser?.id === post.author.id
                ? "relative z-30 flex items-start gap-3"
                : "flex items-start gap-3",
              primaryReply ? (showDisplayText ? "mb-2" : "mb-0") : "mb-3",
            )}
          >
            <AuthorAvatar
              anonymous={isAnonymousPatient}
              avatar={displayAuthor.avatar}
              {...profileNavigation}
              name={displayAuthorName}
            />
            <div className="grid min-w-0 flex-1 gap-0.5">
              <div
                className={cn(
                  "flex min-w-0 items-center gap-x-2 gap-y-1",
                  profilePublicationMode ? "flex-nowrap" : "flex-wrap",
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-1">
                  {profileNavigation.href ? (
                    <Link
                      className={cn(
                        "truncate text-sm font-black leading-tight text-foreground no-underline transition hover:text-foreground hover:no-underline",
                        hasCommunityIdentity ? "min-w-[4ch]" : "min-w-0",
                      )}
                      {...profileNavigation}
                    >
                      {displayAuthorName}
                    </Link>
                  ) : (
                    <h2
                      className={cn(
                        "truncate text-sm font-black leading-tight text-foreground",
                        hasCommunityIdentity ? "min-w-[4ch]" : "min-w-0",
                      )}
                    >
                      {displayAuthorName}
                    </h2>
                  )}
                  {displayAuthor.verified ? (
                    <VerifiedBadgeIcon
                      className="h-3 w-3 shrink-0"
                      aria-label="Perfil verificado"
                    />
                  ) : null}
                  {isPsychologistPost && !profilePublicationMode ? (
                    <span className="ml-1 flex h-0 w-[66px] shrink-0 items-center justify-start feed-favorite-slot">
                      <FeedFavoriteButton
                        author={displayAuthor}
                        distributionExposureId={(primaryReply ?? post).distribution_exposure_id}
                      />
                    </span>
                  ) : null}
                  {hasCommunityIdentity ? (
                    <OriginalPostCommunityLink
                      community={post.community}
                      withAction={Boolean(profileNavigation.href)}
                    />
                  ) : null}
                </div>
              </div>
              {profileNavigation.href ? (
                <Link
                  className="w-fit text-[11px] font-medium leading-[1.15] text-muted no-underline transition hover:text-muted hover:no-underline"
                  {...profileNavigation}
                >
                  <MentorAuthorMeta
                    authorId={displayAuthor.role === "psicologo" ? displayAuthor.id : undefined}
                    community={post.community}
                    badge={displayFeaturedBadge}
                    typeLabel={displayAuthor.type_label}
                    date={
                      <>
                        {displayRelativeTime}
                        {displayWasEdited ? " • editado" : ""}
                      </>
                    }
                  >
                    {displayAuthor.type_label} <span aria-hidden="true">&bull;</span>{" "}
                    {displayRelativeTime}
                    {displayWasEdited ? (
                      <>
                        {" "}
                        <span aria-hidden="true">&bull;</span>{" "}
                        <span className="font-extrabold text-muted">editado</span>
                      </>
                    ) : null}
                  </MentorAuthorMeta>
                </Link>
              ) : (
                <p className="text-[11px] font-medium leading-[1.15] text-muted">
                  {displayTimeLabel}
                </p>
              )}
            </div>
            {authorHeaderExtra ?? (
              <PostHeaderActionMenu
                post={post}
                showOwnerActions={showOwnerActions}
                isReply={Boolean(primaryReply)}
                displayAuthorId={displayAuthor.id}
                reference={displayMediaType === "video" ? displayMediaUrl : null}
              />
            )}
          </div>
        ) : null}
        {showDisplayText ? (
          <div className="grid gap-2">
            {displayTitle ? (
              <Link
                className={cn(
                  "cursor-pointer text-[1.32rem] font-black leading-[1.18] tracking-[-0.02em] text-foreground no-underline transition hover:text-foreground hover:no-underline",
                  isFeedPresentation && "text-foreground dark:text-foreground",
                  profilePublicationMode && "line-clamp-2 text-[1.08rem] leading-[1.22]",
                  desktopPlainLinks &&
                    "md:no-underline md:hover:text-foreground md:hover:no-underline",
                )}
                href={postHref}
              >
                {displayTitle}
              </Link>
            ) : null}
            {profilePublicationMode ? (
              <InlineExpandableText
                className="text-sm leading-6 text-muted"
                expanded={contentExpanded}
                onToggle={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setContentExpanded((current) => !current);
                }}
                text={displayContent}
              />
            ) : (
              <InlineExpandableText
                className={cn(
                  "text-sm leading-6",
                  isFeedPresentation ? "text-muted dark:text-muted" : "text-muted",
                )}
                expanded={false}
                href={postHref}
                text={displayContent}
              />
            )}
          </div>
        ) : null}

        <div
          className={cn(
            "grid",
            primaryReply ? "mt-3" : "mt-4",
            isFeedPresentation ? "gap-3" : "gap-4",
          )}
        >
          {shouldShowPostCarousel ? (
            <PostMediaCarousel
              alt={displayTitle ?? "Mídia da publicação"}
              items={postImageMediaItems}
            />
          ) : (
            <CommunityMediaBlock
              alt={displayTitle ?? "Mídia da publicação"}
              analyticsTarget={displayMediaAnalyticsTarget}
              afterMedia={
                primaryReply
                  ? renderReplyTestimonialSlot(post, primaryReply, null, "media")
                  : undefined
              }
              enableCommunityAutoplay={profilePublicationMode}
              footer={hasVideoContact ? authorWhatsappCta : undefined}
              mediaType={displayMediaType}
              mediaUrl={displayMediaUrl}
              overlayAction={displayMediaOverlayAction}
              thumbnailUrl={displayThumbnailUrl}
              variant={shouldCompactProfileReplyMedia ? "reply" : "post"}
            />
          )}
          {highlightedReplyAfterActions ? null : professionalPreview}
        </div>
        <CommunityActionBar
          className={
            hasPostStyleReplyActions
              ? "mt-4 max-[380px]:flex-wrap max-[380px]:gap-y-1.5 max-[380px]:overflow-visible max-[380px]:[&>div:first-child]:flex-none"
              : primaryReply
                ? "mt-2 sm:mt-3"
                : cn(
                    "mt-4 border-t pt-3",
                    isFeedPresentation ? "border-border dark:border-border" : "border-border",
                  )
          }
          comments={{
            count: hasCompactReplyActions ? undefined : interactionData.comments,
            href: primaryReply
              ? `/comunidades/${post.community.slug}/publicacao/${post.id}/resposta/${primaryReply.id}`
              : postHref,
            label: primaryReply
              ? "Comentários da resposta"
              : isFeedPresentation
                ? "Comentar no post"
                : "Comentários",
          }}
          currentVote={voteSnapshot.currentVote}
          disabled={voteMutation.isPending}
          downvotesCount={
            !primaryReply && shouldShowProfessionalEngagementCounters
              ? voteSnapshot.downvotes
              : undefined
          }
          beforeSaveSlot={actionBarBeforeSaveSlot ?? (hasVideoContact ? null : authorWhatsappCta)}
          endSlot={renderReplyTestimonialSlot(post, primaryReply, footerExtra)}
          onVote={interactiveActions ? handleVote : undefined}
          save={{
            active: saveAction.active,
            count: primaryReply || compactProfilePostActions ? undefined : saveAction.count,
            disabled: saveAction.disabled,
            label: saveAction.label,
            onClick: saveAction.onClick,
          }}
          secondaryActionsPlacement={hasCompactReplyActions ? "inline" : "trailing"}
          share={{
            count: primaryReply ? undefined : shareCount,
            label: primaryReply
              ? "Compartilhar resposta"
              : isFeedPresentation
                ? `Compartilhar post: ${post.title}`
                : displayTitle
                  ? `Compartilhar ${displayTitle}`
                  : "Compartilhar publicação",
            onClick: () => onShare(post),
          }}
          showUpvoteText={hasCompactReplyActions ? false : actionBarShowUpvoteText}
          size={hasCompactReplyActions ? "xs" : "sm"}
          upvotesCount={voteSnapshot.upvotes}
          voteLabel={primaryReply ? "Marcar resposta como útil" : actionBarVoteLabel}
          votePresentation={hasCompactReplyActions ? "inline" : actionBarVotePresentation}
        />
        {highlightedReplyAfterActions && highlightedProfessionalReply ? (
          <div className="mt-4 grid gap-3">{professionalPreview}</div>
        ) : null}
      </div>
      {lectumDownloadDialog}
    </article>
  );
};
