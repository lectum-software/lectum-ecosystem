"use client";

import { MessageCircle, Plus, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useCommunityDetail,
  useFollowCommunity,
  useInfiniteCommunityPosts,
  useUnfollowCommunity,
} from "@/api/callers/community";
import type { CommunityPost } from "@/api/generator/types/community";
import { markDistributionObservationFinished } from "@/components/analytics/distribution-observation-events";
import {
  COMMUNITIES_PER_CAROUSEL,
  isCommunityFeedExhausted,
} from "@/components/community/community-recommendations";
import { CommunityRecommendationsCarousel } from "@/components/community/community-recommendations-carousel";
import {
  feedDeliveryEntries,
  feedVideoEntries,
} from "@/components/community/content-video-feed-selection";
import { ContentVideoScope } from "@/components/community/content-video-host";
import { feedContentRows } from "@/components/community/feed-content-rows";
import { FeedObservationBoundary } from "@/components/community/feed-observation-boundary";
import { PresentationFeedCard } from "@/components/community/presentation-feed-card";
import { useAdaptiveCommunityFeed } from "@/components/community/use-adaptive-community-feed";
import { useCommunityRecommendations } from "@/components/community/use-community-recommendations";
import { filterContentPosts } from "@/components/content-preferences/content-exclusion-filter";
import { useContentExclusions } from "@/components/content-preferences/use-content-exclusions";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingState } from "@/components/ui/loading-state";
import { useAppSelector } from "@/hooks/redux";
import { useLectumShareDialog } from "@/hooks/use-lectum-share-dialog";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import { DEFAULT_COMMUNITY_FEED_HREF } from "@/utils/community";
import { navigateBackFromCommunity } from "@/utils/community-ranking-navigation";
import {
  createLectumShareLinkTarget,
  createLectumSharePostMediaTarget,
} from "@/utils/lectum-share-target";
import {
  CommunityContextSearchHeader,
  CommunityDetailSkeleton,
  CommunityPostSortChips,
  CommunityRulesCard,
} from "../components/community-header";
import { CommunityScrollHeader } from "../components/community-scroll-header";
import { InfinitePostLoader, PostCard } from "../components/post-card";
import {
  COMMUNITY_FLOATING_CREATE_POST_CLASSNAME,
  CommunityPublishOnboarding,
} from "../components/publish-onboarding";
import { PsychologistReplyOnboarding } from "../components/reply-onboarding";
import { useCommunityFeedScrollRestoration } from "../hooks/use-community-feed-scroll-restoration";
import { usePsychologistReplyTip } from "../hooks/use-psychologist-reply-tip";
import {
  COMMUNITY_POST_SORT_PERIODS,
  COMMUNITY_POST_SORTS,
  type CommunityPostSelectedPeriods,
  type CommunityPostSort,
  type CommunityPostSortPeriod,
  communityCreatePostHref,
  communityDetailHref,
  flattenCommunityPostPages,
  PAGE_LIMIT,
  resolveCommunityDetailError,
  resolveFeedError,
  sortCommunityPosts,
} from "../modules/feed-support";
import { CreateCommunityPostLogic } from "../post/new/logic";

export type CommunityRouteLogicProps = {
  suppressPublishOnboarding?: boolean;
};

export const CommunityDetailLogic = ({
  slug,
  suppressPublishOnboarding = false,
}: { slug: string } & CommunityRouteLogicProps) => {
  const router = useRouter();
  const conversion = useProgressiveConversion();
  const currentUser = useAppSelector((state) => state.user);
  const isPsychologistUser = currentUser?.role === "psicologo";
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedSort = COMMUNITY_POST_SORTS.find(
    (item) => item.value === searchParams.get("sort"),
  )?.value;
  const sort: CommunityPostSort =
    requestedSort && (requestedSort !== "opportunities" || isPsychologistUser)
      ? requestedSort
      : isPsychologistUser
        ? "opportunities"
        : "featured";
  const sortPeriods = useMemo(() => {
    const periods: CommunityPostSelectedPeriods = {};
    for (const key of ["commented", "voted"] as const) {
      const period = COMMUNITY_POST_SORT_PERIODS.find(
        (item) => item.value === searchParams.get(`${key}Period`),
      )?.value;
      if (period) periods[key] = period;
    }
    return periods;
  }, [searchParams]);
  const setSort = (value: CommunityPostSort, period?: CommunityPostSortPeriod) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("sort", value);
    if (period && (value === "commented" || value === "voted")) next.set(`${value}Period`, period);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const [communitySearchOpen, setCommunitySearchOpen] = useState(false);
  const [communitySearch, setCommunitySearch] = useState("");
  const deferredCommunitySearch = useDeferredValue(communitySearch.trim());
  const communitySearchInputRef = useRef<HTMLInputElement>(null);
  const communitySearchReturnStateRef = useRef<{ scrollY: number } | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [followingOverride, setFollowingOverride] = useState<boolean | null>(null);
  const [createPostModalOpen, setCreatePostModalOpen] = useState(false);
  const detail = useCommunityDetail(slug);
  const postsQueryParams = useMemo(
    () => ({
      limit: PAGE_LIMIT,
      sort,
      ...(sort === "commented" && sortPeriods.commented ? { period: sortPeriods.commented } : {}),
      ...(sort === "voted" && sortPeriods.voted ? { period: sortPeriods.voted } : {}),
      ...(communitySearchOpen && deferredCommunitySearch
        ? { search: deferredCommunitySearch }
        : {}),
    }),
    [communitySearchOpen, deferredCommunitySearch, sort, sortPeriods.commented, sortPeriods.voted],
  );
  const exclusions = useContentExclusions(sort === "featured" && !postsQueryParams.search);
  const adaptive = useAdaptiveCommunityFeed(
    Boolean(detail.data) && sort === "featured" && !postsQueryParams.search,
    slug,
    exclusions,
  );
  const postsQuery = useInfiniteCommunityPosts(
    slug,
    postsQueryParams,
    Boolean(detail.data) && !adaptive.probing && !adaptive.active,
  );
  const followMutation = useFollowCommunity();
  const unfollowMutation = useUnfollowCommunity();
  const { shareLectumTarget } = useLectumShareDialog({
    onShared: (target) => {
      setShareFeedback(target.replyId ?? target.postId);
      window.setTimeout(() => setShareFeedback(null), 2400);
    },
  });
  const community = detail.data?.community;
  const loadedPosts = useMemo(
    () =>
      adaptive.active
        ? adaptive.videos.flatMap((video) => (video.kind === "presentation" ? [] : [video.post]))
        : filterContentPosts(flattenCommunityPostPages(postsQuery.data?.pages), exclusions, false),
    [adaptive.active, adaptive.videos, postsQuery.data?.pages, exclusions],
  );
  const sortedPosts = useMemo(
    () => (adaptive.active ? loadedPosts : sortCommunityPosts(loadedPosts, sort, sortPeriods)),
    [adaptive.active, loadedPosts, sort, sortPeriods],
  );
  const replyTip = usePsychologistReplyTip(sortedPosts, JSON.stringify([slug, postsQueryParams]));
  const posts = sort === "featured" ? sortedPosts : replyTip.posts;
  const rows = feedContentRows(posts, adaptive.active ? adaptive.videos : undefined);
  const detailError = detail.isError ? resolveCommunityDetailError(detail.error) : null;
  const postsError = adaptive.active
    ? adaptive.error
      ? "Não foi possível carregar os próximos vídeos."
      : null
    : postsQuery.isError
      ? resolveFeedError(postsQuery.error)
      : null;
  const membershipPending = followMutation.isPending || unfollowMutation.isPending;
  const following = followingOverride ?? Boolean(community?.following);
  const hasCommunitySearchTerm = communitySearchOpen && deferredCommunitySearch.length > 0;
  const isInitialPostsLoading =
    adaptive.probing ||
    (!adaptive.active && (postsQuery.isLoading || postsQuery.isPending) && posts.length === 0) ||
    replyTip.isPreparing;
  const showRecommendations = isCommunityFeedExhausted({
    success: (adaptive.active || postsQuery.isSuccess) && detail.isSuccess,
    loading:
      isInitialPostsLoading ||
      (adaptive.active ? adaptive.loadingMore : postsQuery.isFetchingNextPage),
    error: Boolean(postsError) || detail.isError,
    hasNextPage: adaptive.active ? adaptive.hasNext : postsQuery.hasNextPage,
    searching: communitySearchOpen,
  });
  const recommendations = useCommunityRecommendations(showRecommendations, community);
  const fetchNextCommunityPostsPage = adaptive.active
    ? adaptive.loadMore
    : postsQuery.fetchNextPage;
  const hasNextCommunityPostsPage = adaptive.active ? adaptive.hasNext : postsQuery.hasNextPage;
  const isFetchingCommunityPosts = adaptive.active ? adaptive.loadingMore : postsQuery.isFetching;
  const isFetchingNextCommunityPostsPage = adaptive.active
    ? adaptive.loadingMore
    : postsQuery.isFetchingNextPage;
  const loadMoreCommunityPosts = useCallback(() => {
    if (adaptive.active && adaptive.error) return;
    if (
      !hasNextCommunityPostsPage ||
      isFetchingCommunityPosts ||
      isFetchingNextCommunityPostsPage
    ) {
      return;
    }

    void fetchNextCommunityPostsPage();
  }, [
    adaptive.active,
    adaptive.error,
    fetchNextCommunityPostsPage,
    hasNextCommunityPostsPage,
    isFetchingCommunityPosts,
    isFetchingNextCommunityPostsPage,
  ]);
  useCommunityFeedScrollRestoration({
    canLoadMore: Boolean(hasNextCommunityPostsPage),
    isLoadingMore: isFetchingNextCommunityPostsPage,
    itemCount: rows.length,
    onLoadMore: loadMoreCommunityPosts,
    ready: Boolean(community) && !isInitialPostsLoading && !postsError,
  });

  useEffect(() => {
    if (!communitySearchOpen) return;

    communitySearchInputRef.current?.focus();
  }, [communitySearchOpen]);

  const openCommunitySearch = () => {
    communitySearchReturnStateRef.current = {
      scrollY: typeof window === "undefined" ? 0 : window.scrollY,
    };
    setCommunitySearch("");
    setCommunitySearchOpen(true);
  };

  const closeCommunitySearch = () => {
    const returnState = communitySearchReturnStateRef.current;

    setCommunitySearch("");
    setCommunitySearchOpen(false);

    if (returnState && typeof window !== "undefined") {
      const { scrollY } = returnState;

      window.requestAnimationFrame(() => {
        window.scrollTo({ behavior: "auto", top: scrollY });
        window.setTimeout(() => window.scrollTo({ behavior: "auto", top: scrollY }), 0);
      });
    }

    communitySearchReturnStateRef.current = null;
  };

  const sharePost = async (post: CommunityPost) => {
    if (typeof window === "undefined") return;

    const socialTarget = createLectumSharePostMediaTarget(post);
    await shareLectumTarget(socialTarget ?? createLectumShareLinkTarget(post));
  };

  const shareCommunity = async () => {
    if (!community || typeof window === "undefined") return;

    const url = `${window.location.origin}${communityDetailHref(community.slug)}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: community.name, url });
      } else {
        await navigator.clipboard.writeText(url);
      }
      setShareFeedback(community.id);
      window.setTimeout(() => setShareFeedback(null), 2400);
    } catch {
      setShareFeedback(null);
    }
  };

  const toggleFollow = useCallback(() => {
    if (!community || membershipPending) return;

    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_comunidade", {
        intent: {
          payload: {
            communitySlug: community.slug,
          },
          type: "follow_community",
        },
      });
      return;
    }

    const previousFollowing = following;
    const nextFollowing = !previousFollowing;
    setFollowingOverride(nextFollowing);

    const mutation = previousFollowing ? unfollowMutation : followMutation;
    mutation.mutate(community.slug, {
      onError: () => {
        setFollowingOverride(previousFollowing);
      },
      onSuccess: (data) => {
        setFollowingOverride(data.following);
      },
    });
  }, [community, conversion, followMutation, following, membershipPending, unfollowMutation]);

  useEffect(() => {
    if (!conversion.isAuthenticated || !community || following || membershipPending) return;

    const intent = conversion.consumePendingIntent(
      (candidate) =>
        candidate.type === "follow_community" &&
        String(candidate.payload?.communitySlug ?? "") === community.slug,
    );

    if (!intent) return;

    window.setTimeout(toggleFollow, 0);
  }, [community, conversion, following, membershipPending, toggleFollow]);

  const handleCreatePostClick = (event: ReactMouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();

    if (conversion.isAuthenticated) {
      setCreatePostModalOpen(true);
      return;
    }

    conversion.requestConversion("trigger_comentar", {
      intent: {
        returnTo: href,
        type: "create_post",
      },
    });
  };

  return (
    <PrivateTemplate
      allowAnonymous
      bottomNavigationCenterAction={
        community
          ? {
              ariaLabel: "Criar publicação nesta comunidade",
              href: communityCreatePostHref(community.slug),
              onClick: (event) =>
                handleCreatePostClick(event, communityCreatePostHref(community.slug)),
              scroll: false,
            }
          : undefined
      }
      contentClassName="lectum-mobile-main-scrollbar-hidden !pt-0 bg-background sm:!pt-0"
      navigationTheme="solidWhite"
      showHeader
    >
      <section className="mx-auto grid w-full max-w-[430px] gap-4 sm:max-w-2xl lg:max-w-[760px]">
        {detail.isLoading || detail.isPending ? <CommunityDetailSkeleton /> : null}

        {detailError ? (
          <EmptyState
            action={
              <Button asChild variant="outline">
                <Link href={DEFAULT_COMMUNITY_FEED_HREF}>Voltar ao feed</Link>
              </Button>
            }
            description={detailError}
            icon={UsersRound}
            title="Comunidade indisponível"
          />
        ) : null}

        {community ? (
          <>
            {communitySearchOpen ? (
              <CommunityContextSearchHeader
                communityName={community.name}
                inputRef={communitySearchInputRef}
                onBack={closeCommunitySearch}
                onSearchChange={setCommunitySearch}
                search={communitySearch}
              />
            ) : (
              <CommunityScrollHeader
                key={`header-${community.slug}`}
                community={community}
                following={following}
                membershipPending={membershipPending}
                onBack={() => navigateBackFromCommunity(router)}
                onSearch={openCommunitySearch}
                onShare={shareCommunity}
                onToggleFollow={toggleFollow}
              />
            )}

            {communitySearchOpen ? null : (
              <CommunityRulesCard key={community.slug} rules={community.rules} />
            )}

            {shareFeedback ? (
              <InlineAlert title="Link preparado" variant="success">
                Link copiado ou enviado para compartilhamento.
              </InlineAlert>
            ) : null}

            {followMutation.isError || unfollowMutation.isError ? (
              <InlineAlert title="Não foi possível atualizar participação" variant="error">
                Tente novamente em alguns instantes.
              </InlineAlert>
            ) : null}

            <div className="grid gap-3">
              <CommunityPostSortChips
                showProfessionalOptions={isPsychologistUser}
                onChange={setSort}
                onPeriodChange={(value, period) => {
                  setSort(value, period);
                }}
                periods={sortPeriods}
                value={sort}
              />
            </div>

            {isInitialPostsLoading ? (
              <div className="grid min-h-[220px] place-items-center rounded-[22px] border border-border bg-surface shadow-[var(--lectum-shadow-soft)]">
                <LoadingState label="Carregando posts da comunidade" />
              </div>
            ) : null}

            {postsError ? (
              <InlineAlert title="Posts indisponíveis" variant="error">
                {postsError}
                {adaptive.active ? (
                  <Button onClick={() => void adaptive.loadMore()} variant="outline">
                    Tentar novamente
                  </Button>
                ) : null}
              </InlineAlert>
            ) : null}

            {!isInitialPostsLoading && !postsError && rows.length === 0 ? (
              <EmptyState
                action={
                  hasCommunitySearchTerm ? (
                    <Button onClick={() => setCommunitySearch("")} type="button" variant="outline">
                      Limpar busca
                    </Button>
                  ) : (
                    <Button asChild>
                      <Link
                        href={communityCreatePostHref(community.slug)}
                        onClick={(event) =>
                          handleCreatePostClick(event, communityCreatePostHref(community.slug))
                        }
                        scroll={false}
                      >
                        Criar primeiro post
                      </Link>
                    </Button>
                  )
                }
                description={
                  hasCommunitySearchTerm
                    ? "Nenhum post ou comentário publicado nesta comunidade corresponde ao termo buscado."
                    : "Ainda não há publicações nesta comunidade. Seja a primeira pessoa a iniciar uma conversa."
                }
                icon={MessageCircle}
                title={
                  hasCommunitySearchTerm
                    ? "Nenhum resultado nesta comunidade"
                    : "Comunidade sem posts"
                }
              />
            ) : null}

            {!isInitialPostsLoading && rows.length > 0 ? (
              <ContentVideoScope
                mode="feed"
                selection="featured"
                authoritative={adaptive.active}
                revision={
                  adaptive.active ? adaptive.revision : (postsQuery.data?.pages.length ?? 0)
                }
                entries={
                  adaptive.active ? feedDeliveryEntries(adaptive.videos) : feedVideoEntries(posts)
                }
                hasNextPage={Boolean(hasNextCommunityPostsPage)}
                onLoadMore={() => fetchNextCommunityPostsPage()}
                onVideoPassed={adaptive.active ? markDistributionObservationFinished : undefined}
              >
                <div className="grid gap-4">
                  {rows.map(({ post, presentation, key, exposureId }) => (
                    <FeedObservationBoundary key={key} exposureId={exposureId}>
                      {presentation ? (
                        <PresentationFeedCard delivery={presentation} />
                      ) : post ? (
                        <PostCard
                          onShare={sharePost}
                          post={post}
                          replyTipTarget={post.id === replyTip.targetPostId}
                          onOpen={post.id === replyTip.targetPostId ? replyTip.dismiss : undefined}
                          showCommunityHeader={false}
                        />
                      ) : null}
                    </FeedObservationBoundary>
                  ))}
                </div>
              </ContentVideoScope>
            ) : null}

            {!adaptive.active &&
            postsQuery.isFetching &&
            !postsQuery.isFetchingNextPage &&
            !isInitialPostsLoading ? (
              <LoadingState label="Atualizando posts" />
            ) : null}

            <InfinitePostLoader
              hasNextPage={Boolean(hasNextCommunityPostsPage)}
              isLoading={isFetchingNextCommunityPostsPage}
              label="Carregando mais posts"
              onLoadMore={loadMoreCommunityPosts}
            />
            {showRecommendations ? (
              <CommunityRecommendationsCarousel
                communities={recommendations.slice(0, COMMUNITIES_PER_CAROUSEL)}
              />
            ) : null}
          </>
        ) : null}
      </section>

      {replyTip.targetPostId &&
      !suppressPublishOnboarding &&
      !isInitialPostsLoading &&
      !postsError &&
      !createPostModalOpen ? (
        <PsychologistReplyOnboarding onDismiss={replyTip.dismiss} />
      ) : null}

      {community ? (
        <Link
          aria-label="Criar publicação nesta comunidade"
          className={COMMUNITY_FLOATING_CREATE_POST_CLASSNAME}
          href={communityCreatePostHref(community.slug)}
          scroll={false}
          onClick={(event) => handleCreatePostClick(event, communityCreatePostHref(community.slug))}
          title="Criar publicação"
        >
          <Plus
            className="h-8 w-8 stroke-[2.4] transition group-hover:scale-105"
            aria-hidden="true"
          />
          <span className="sr-only">Criar publicação</span>
        </Link>
      ) : null}

      {community && !suppressPublishOnboarding && !createPostModalOpen ? (
        <CommunityPublishOnboarding
          createPostHref={communityCreatePostHref(community.slug)}
          onCreatePostClick={handleCreatePostClick}
          variant="bottomNavigation"
        />
      ) : null}

      {createPostModalOpen ? (
        <CreateCommunityPostLogic
          asModalSlot
          onCloseComplete={() => setCreatePostModalOpen(false)}
        />
      ) : null}
    </PrivateTemplate>
  );
};
