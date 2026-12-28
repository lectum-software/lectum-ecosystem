"use client";

import Link from "next/link";
import { type ComponentProps, useState } from "react";
import type { PostListPost, PostProfessionalReply } from "@/api/generator/types/posts";
import { useContentAttentionTracking } from "@/components/analytics/content-attention-tracker";
import { recordDistributionProfileEntry } from "@/components/analytics/distribution-contact-binding";
import {
  CommunityMediaBlock,
  type CommunityMediaOverlayAction,
} from "@/components/community/community-media-frame";
import {
  CommunityWhatsAppCta,
  toCommunityWhatsAppIdentity,
} from "@/components/community/community-whatsapp-cta";
import { FeedFavoriteButton } from "@/components/community/feed-favorite-button";
import { InlineExpandableText } from "@/components/community/inline-expandable-text";
import { MentorAuthorMeta } from "@/components/community/mentor-author-meta";
import { VerifiedBadgeIcon } from "@/components/ui/verified-badge";
import { CaptionOverflowMenu } from "@/components/video-captions/transcript";
import { cn } from "@/lib/utils";
import {
  formatCommunityPostTime as formatPostTimeLabel,
  getCommunityAuthorDisplayName,
} from "@/utils/community-display";
import { AuthorAvatar } from "./community-post-card-author";
import { MoreProfessionalReplies } from "./more-professional-replies";

export const replySurfaceClass =
  "rounded-[18px] border border-border bg-surface-muted p-4 dark:border-primary/20 dark:bg-primary/5";

export const ProfessionalReplyPreview = ({
  community,
  postHref,
  overlayAction,
  presentation = "default",
  profilePublicationMode,
  reply,
  showWhatsappCta = true,
}: {
  community: { id?: string; slug: string; name: string; category: string | null };
  overlayAction?: CommunityMediaOverlayAction;
  postHref?: string;
  presentation?: "default" | "feed";
  profilePublicationMode?: boolean;
  reply: PostProfessionalReply | null;
  showWhatsappCta?: boolean;
}) => {
  const [contentExpanded, setContentExpanded] = useState(false);
  const replyAttentionTarget =
    reply?.author.role === "psicologo"
      ? ({
          targetId: reply.id,
          targetType: "reply",
        } as const)
      : null;
  const setReplyAttentionElement = useContentAttentionTracking(replyAttentionTarget);

  if (!reply) return null;

  const isFeedPresentation = presentation === "feed";
  const profileHref = `/psicologos/${reply.author.id}`;
  const onProfileNavigate = () =>
    recordDistributionProfileEntry(reply.author.id, reply.distribution_exposure_id);
  const authorDisplayName = getCommunityAuthorDisplayName(reply.author);
  const featuredBadge = reply.author.featured_badge;
  const whatsappCta =
    showWhatsappCta && reply.author.whatsapp_url ? (
      <CommunityWhatsAppCta
        attached={Boolean(reply.media_url)}
        className={cn(!reply.media_url && !isFeedPresentation && "mt-3")}
        psychologist={toCommunityWhatsAppIdentity(reply.author)}
        trackingContext={{
          distributionExposureId: reply.distribution_exposure_id,
          pageKind: "community_post",
          path: postHref,
          targetId: reply.id,
          targetType: "post_reply",
        }}
      />
    ) : null;

  if (isFeedPresentation) {
    return (
      <div
        className="relative grid min-w-0 cursor-pointer grid-cols-[18px_minmax(0,1fr)] gap-2 rounded-2xl border border-border bg-surface-muted p-3 dark:border-primary/20 dark:bg-primary/5"
        ref={setReplyAttentionElement}
      >
        {postHref ? (
          <Link
            aria-label="Abrir post pela resposta profissional em destaque"
            className="absolute inset-0 z-0 cursor-pointer rounded-2xl"
            href={postHref}
          />
        ) : null}
        <div className="pointer-events-none flex justify-center pt-1" aria-hidden="true">
          <span className="h-full min-h-24 w-px rounded-full bg-surface-muted dark:bg-primary/25" />
        </div>
        <div className="relative z-10 min-w-0">
          <div className="flex min-w-0 items-start gap-2.5">
            <AuthorAvatar
              avatar={reply.author.avatar}
              href={profileHref}
              onNavigate={onProfileNavigate}
              name={authorDisplayName}
              size="lg"
            />
            <div className="grid min-w-0 flex-1 gap-0.5">
              <div className="flex min-w-0 items-center gap-x-2 gap-y-1">
                <span className="inline-flex min-w-0 flex-1 items-center gap-1">
                  <Link
                    className="min-w-0 truncate text-sm font-black leading-tight text-foreground no-underline transition hover:text-foreground hover:no-underline"
                    href={profileHref}
                    onNavigate={onProfileNavigate}
                  >
                    {authorDisplayName}
                  </Link>
                  {reply.author.verified ? (
                    <VerifiedBadgeIcon
                      className="h-3 w-3 shrink-0"
                      aria-label="Perfil verificado"
                    />
                  ) : null}
                  <span className="ml-1 flex h-0 w-[66px] shrink-0 items-center justify-start feed-favorite-slot">
                    <FeedFavoriteButton
                      author={reply.author}
                      distributionExposureId={reply.distribution_exposure_id}
                    />
                  </span>
                  <CaptionOverflowMenu
                    reference={reply.media_type === "video" ? reply.media_url : null}
                    authorId={reply.author.id}
                    preferenceContext={{
                      professionalId: reply.author.id,
                      communityId: community.id,
                    }}
                  />
                </span>
              </div>
              <Link
                className="min-w-0 cursor-pointer text-[11px] font-medium leading-[1.15] text-muted no-underline transition hover:text-muted hover:no-underline"
                href={profileHref}
                onNavigate={onProfileNavigate}
              >
                <MentorAuthorMeta
                  authorId={reply.author.role === "psicologo" ? reply.author.id : undefined}
                  community={community}
                  badge={featuredBadge}
                  typeLabel={reply.author.type_label}
                  date={formatPostTimeLabel(reply.created_at, reply.edited_at)}
                >
                  {reply.author.type_label} <span aria-hidden="true">&bull;</span>{" "}
                  {formatPostTimeLabel(reply.created_at, reply.edited_at)}
                </MentorAuthorMeta>
              </Link>
            </div>
          </div>
          <div className="mt-2">
            <InlineExpandableText
              className="text-sm leading-6 text-muted dark:text-muted"
              expanded={contentExpanded}
              onToggle={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setContentExpanded((current) => !current);
              }}
              text={reply.content}
            />
          </div>
          {reply.media_url ? (
            <CommunityMediaBlock
              alt="Mídia da resposta profissional"
              analyticsTarget={
                reply.media_type === "video"
                  ? {
                      targetId: reply.id,
                      targetType: "reply",
                      distributionExposureId: reply.distribution_exposure_id,
                    }
                  : undefined
              }
              className="mt-3"
              footer={whatsappCta}
              mediaType={reply.media_type}
              mediaUrl={reply.media_url}
              overlayAction={overlayAction}
              roundedClassName="rounded-[18px]"
              thumbnailUrl={reply.thumbnail_url}
              variant="reply"
            />
          ) : whatsappCta ? (
            <div className="mt-3 flex justify-end">{whatsappCta}</div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className={replySurfaceClass} ref={setReplyAttentionElement}>
      {!profilePublicationMode ? (
        <p className="mb-3 text-[11px] font-medium tracking-normal text-muted">
          Resposta profissional
        </p>
      ) : null}
      <div className="mb-2 flex items-center gap-2">
        <AuthorAvatar
          avatar={reply.author.avatar}
          href={profileHref}
          onNavigate={onProfileNavigate}
          name={authorDisplayName}
          size="lg"
        />
        <div className="grid min-w-0 flex-1 gap-0.5">
          <div
            className={cn(
              "flex min-w-0 items-center gap-x-2 gap-y-1",
              profilePublicationMode ? "flex-nowrap" : "flex-wrap",
            )}
          >
            <span className="inline-flex min-w-0 flex-1 items-center gap-1">
              <Link
                className="min-w-0 truncate text-sm font-black leading-tight text-foreground no-underline transition hover:text-foreground hover:no-underline"
                href={profileHref}
                onNavigate={onProfileNavigate}
              >
                {authorDisplayName}
              </Link>
              {reply.author.verified ? (
                <VerifiedBadgeIcon className="h-3 w-3 shrink-0" aria-label="Perfil verificado" />
              ) : null}
              <span className="ml-1 flex h-0 w-[66px] shrink-0 items-center justify-start feed-favorite-slot">
                <FeedFavoriteButton
                  author={reply.author}
                  distributionExposureId={reply.distribution_exposure_id}
                />
              </span>
              <CaptionOverflowMenu
                reference={reply.media_type === "video" ? reply.media_url : null}
                authorId={reply.author.id}
                preferenceContext={{ professionalId: reply.author.id, communityId: community.id }}
              />
            </span>
          </div>
          <Link
            className="w-fit text-[11px] font-medium leading-[1.15] text-muted no-underline transition hover:text-muted hover:no-underline"
            href={profileHref}
            onNavigate={onProfileNavigate}
          >
            <MentorAuthorMeta
              authorId={reply.author.role === "psicologo" ? reply.author.id : undefined}
              community={community}
              badge={featuredBadge}
              typeLabel={reply.author.type_label}
              date={formatPostTimeLabel(reply.created_at, reply.edited_at)}
            >
              {reply.author.type_label} • {formatPostTimeLabel(reply.created_at, reply.edited_at)}
            </MentorAuthorMeta>
          </Link>
        </div>
      </div>
      {reply.title && !profilePublicationMode ? (
        <h4 className="mb-1 text-sm font-black text-foreground">{reply.title}</h4>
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
          text={reply.content}
        />
      ) : (
        <p className="text-sm leading-6 text-foreground">{reply.content}</p>
      )}
      {reply.media_url ? (
        <CommunityMediaBlock
          alt={reply.title ?? "Mídia da resposta profissional"}
          analyticsTarget={
            reply.media_type === "video"
              ? {
                  targetId: reply.id,
                  targetType: "reply",
                  distributionExposureId: reply.distribution_exposure_id,
                }
              : undefined
          }
          className="mt-3"
          footer={whatsappCta}
          mediaType={reply.media_type}
          mediaUrl={reply.media_url}
          overlayAction={overlayAction}
          roundedClassName="rounded-[18px]"
          thumbnailUrl={reply.thumbnail_url}
          variant="reply"
        />
      ) : (
        whatsappCta
      )}
    </div>
  );
};

export const PostProfessionalReplies = ({
  post,
  showMoreReplies,
  ...props
}: Omit<ComponentProps<typeof ProfessionalReplyPreview>, "community"> & {
  post: PostListPost;
  showMoreReplies: boolean;
}) => (
  <>
    <ProfessionalReplyPreview {...props} community={post.community} />
    {showMoreReplies && props.reply && props.postHref ? (
      <MoreProfessionalReplies href={props.postHref} post={post} />
    ) : null}
  </>
);
