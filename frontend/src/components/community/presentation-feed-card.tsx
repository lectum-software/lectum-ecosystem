"use client";

import Link from "next/link";
import { useState } from "react";
import type { FeedPresentationDelivery } from "@/api/req/community/feed-flow-contract";
import { recordDistributionProfileEntry } from "@/components/analytics/distribution-contact-binding";
import { VerifiedBadgeIcon } from "@/components/ui/verified-badge";
import { CaptionOverflowMenu } from "@/components/video-captions/transcript";
import { getCommunityAuthorDisplayName } from "@/utils/community-display";
import { CommunityMediaBlock } from "./community-media-frame";
import { AuthorAvatar } from "./community-post-card-author";
import { CommunityWhatsAppCta, toCommunityWhatsAppIdentity } from "./community-whatsapp-cta";
import { FeedFavoriteButton } from "./feed-favorite-button";
import { InlineExpandableText } from "./inline-expandable-text";
import { presentationSourceEntry } from "./presentation-content-video";

export function PresentationFeedCard({ delivery }: { delivery: FeedPresentationDelivery }) {
  const { author, bio, mediaUrl } = delivery.presentation;
  const name = getCommunityAuthorDisplayName(author);
  const [expanded, setExpanded] = useState(false);
  const navigation = {
    href: `/psicologos/${encodeURIComponent(author.id)}`,
    onNavigate: () => recordDistributionProfileEntry(author.id, delivery.exposureId),
  };
  return (
    <article
      className="w-full overflow-hidden rounded-[22px] border border-border bg-surface p-4 shadow-[var(--lectum-shadow-soft)] transition"
      data-presentation-feed-card
    >
      <div className="mb-3 flex items-start gap-3">
        <AuthorAvatar avatar={author.avatar} name={name} {...navigation} />
        <div className="grid min-w-0 flex-1 gap-0.5">
          <div className="flex min-w-0 items-center gap-1">
            <Link
              className="truncate text-sm font-black leading-tight text-foreground no-underline transition hover:text-foreground hover:no-underline"
              {...navigation}
            >
              {name}
            </Link>
            <VerifiedBadgeIcon className="h-3 w-3 shrink-0" aria-label="Perfil verificado" />
            <span className="ml-1 flex h-0 w-[66px] shrink-0 items-center justify-start feed-favorite-slot">
              <FeedFavoriteButton author={author} distributionExposureId={delivery.exposureId} />
            </span>
          </div>
          <Link
            className="w-fit text-[11px] font-medium leading-[1.15] text-muted no-underline hover:text-muted hover:no-underline"
            {...navigation}
          >
            {author.type_label}
          </Link>
        </div>
        <CaptionOverflowMenu
          reference={mediaUrl}
          authorId={author.id}
          preferenceContext={{ professionalId: author.id }}
        />
      </div>
      <div className="grid gap-2">
        <h2 className="text-[1.32rem] font-black leading-[1.18] text-foreground">
          Olá, sou {name}
        </h2>
        <InlineExpandableText
          className="text-sm leading-6 text-muted"
          text={bio}
          expanded={expanded}
          onToggle={() => setExpanded((value) => !value)}
        />
      </div>
      <div className="mt-4">
        <CommunityMediaBlock
          alt={name}
          mediaType="video"
          mediaUrl={mediaUrl}
          enableFeedAutoplay
          presentationEntry={presentationSourceEntry(delivery)}
          footer={
            <CommunityWhatsAppCta
              psychologist={toCommunityWhatsAppIdentity(author)}
              trackingContext={{
                distributionExposureId: delivery.exposureId,
                pageKind: "community_feed",
                targetType: "psychologist",
                targetId: author.id,
              }}
            />
          }
        />
      </div>
    </article>
  );
}
