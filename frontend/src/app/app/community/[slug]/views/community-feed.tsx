"use client";

import { CalendarDays, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Fragment,
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFeedCommunityOptions, useInfiniteCommunityFeedPosts } from "@/api/callers/community";
import type { CommunityFeedScope, CommunityPost } from "@/api/generator/types/community";
import { markDistributionObservationFinished } from "@/components/analytics/distribution-observation-events";
import {
  COMMUNITIES_PER_CAROUSEL,
  communityCarouselOffset,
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
import { ContextualThemeQuestion } from "@/components/content-preferences/contextual-theme-question";
import { ThemeSelectionOnboarding } from "@/components/content-preferences/theme-selection-onboarding";
import { useContentExclusions } from "@/components/content-preferences/use-content-exclusions";
import { useHomeThemeOnboarding } from "@/components/content-preferences/use-home-theme-onboarding";
import { useHomeThemeQuestion } from "@/components/content-preferences/use-home-theme-question";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingState } from "@/components/ui/loading-state";
import { useAppSelector } from "@/hooks/redux";
import { useFeedVariationSeed } from "@/hooks/use-feed-variation-seed";
import { useLectumShareDialog } from "@/hooks/use-lectum-share-dialog";
import { cn } from "@/lib/utils";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import {
  COMMUNITY_CREATE_POST_HREF,
  COMMUNITY_EXPLORE_HREF,
  COMMUNITY_FEED_SLUG,
} from "@/utils/community";
import {
  createLectumShareLinkTarget,
  createLectumSharePostMediaTarget,
} from "@/utils/lectum-share-target";
import { CommunityPostSortChips } from "../components/community-header";
import { FeedCommunitySelect, FeedSearchMenu, FilterMenu } from "../components/feed-controls";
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
  flattenCommunityPostPages,
  PAGE_LIMIT,
  resolveFeedError,
} from "../modules/feed-support";
import type { CommunityRouteLogicProps } from "./community-detail";

const CreateCommunityPostLogic = dynamic(() =>
  import("../post/new/logic").then((module) => module.CreateCommunityPostLogic),
);

export const CommunityFeedLogic = ({
  suppressPublishOnboarding = false,
}: CommunityRouteLogicProps = {}) => {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const conversion = useProgressiveConversion();
  const currentUser = useAppSelector((state) => state.user);
  const isPsychologistUser = currentUser?.role === "psicologo";
  const pathname = usePathname();
  const router = useRouter();
  const professionalSort: CommunityPostSort =
    COMMUNITY_POST_SORTS.find((item) => item.value === searchParams.get("sort"))?.value ??
    "opportunities";
  const sortPeriods = useMemo(() => {
    const periods: CommunityPostSelectedPeriods = {};
    for (const key of ["commented", "voted"] as const) {
      const selected = COMMUNITY_POST_SORT_PERIODS.find(
        (item) => item.value === searchParams.get(`${key}Period`),
      )?.value;
      if (selected) periods[key] = selected;
    }
    return periods;
  }, [searchParams]);
  const setProfessionalSort = (
    value: CommunityPostSort,
    selectedPeriod?: CommunityPostSortPeriod,
  ) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("sort", value);
    if (selectedPeriod && (value === "commented" || value === "voted")) {
      next.set(`${value}Period`, selectedPeriod);
    }
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const sort = isPsychologistUser ? professionalSort : "featured";
  const period = sort === "commented" || sort === "voted" ? sortPeriods[sort] : undefined;
  const routeSlug = typeof params.slug === "string" ? params.slug : COMMUNITY_FEED_SLUG;
  const queryCommunitySlug = searchParams.get("community")?.trim() || null;
  const selectedCommunitySlug =
    queryCommunitySlug ?? (routeSlug !== COMMUNITY_FEED_SLUG ? routeSlug : null);
  const [scope, setScope] = useState<CommunityFeedScope>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [communityMenuOpen, setCommunityMenuOpen] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [createPostModalOpen, setCreatePostModalOpen] = useState(false);
  const lastScrollY = useRef(0);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search.trim());
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const createPostHref = selectedCommunitySlug
    ? `${COMMUNITY_CREATE_POST_HREF}?community=${encodeURIComponent(selectedCommunitySlug)}`
    : COMMUNITY_CREATE_POST_HREF;
  const variationSeed = useFeedVariationSeed();
  const query = useMemo(
    () => ({
      limit: PAGE_LIMIT,
      seed: variationSeed || undefined,
      scope,
      sort,
      ...(period ? { period } : {}),
      ...(deferredSearch ? { search: deferredSearch } : {}),
      ...(selectedCommunitySlug ? { community: selectedCommunitySlug } : {}),
    }),
    [deferredSearch, scope, selectedCommunitySlug, variationSeed, sort, period],
  );
  const communitiesQuery = useFeedCommunityOptions();
  const themeOnboarding = useHomeThemeOnboarding(
    pathname === "/" && !selectedCommunitySlug && !isPsychologistUser && !suppressPublishOnboarding,
    currentUser?.id ?? null,
  );
  const exclusions = useContentExclusions(
    sort === "featured" && scope === "all" && !deferredSearch,
  );
  const adaptive = useAdaptiveCommunityFeed(
    themeOnboarding.ready &&
      variationSeed > 0 &&
      sort === "featured" &&
      scope === "all" &&
      !deferredSearch,
    selectedCommunitySlug,
    exclusions,
  );
  const feed = useInfiniteCommunityFeedPosts(
    query,
    themeOnboarding.ready && variationSeed > 0 && !adaptive.probing && !adaptive.active,
    themeOnboarding.communityIds,
  );
  const { shareLectumTarget } = useLectumShareDialog({
    onShared: (target) => {
      setShareFeedback(target.replyId ?? target.postId);
      window.setTimeout(() => setShareFeedback(null), 2400);
    },
  });
  const loadedPosts = useMemo(
    () =>
      adaptive.active
        ? adaptive.videos.flatMap((video) => (video.kind === "presentation" ? [] : [video.post]))
        : filterContentPosts(
            flattenCommunityPostPages(feed.data?.pages),
            exclusions,
            !selectedCommunitySlug,
          ),
    [adaptive.active, adaptive.videos, feed.data?.pages, exclusions, selectedCommunitySlug],
  );
  const replyTip = usePsychologistReplyTip(loadedPosts, JSON.stringify(query));
  const posts = loadedPosts;
  const rows = feedContentRows(posts, adaptive.active ? adaptive.videos : undefined);
  const errorMessage = adaptive.active
    ? adaptive.error
      ? "Não foi possível carregar os próximos vídeos."
      : null
    : feed.isError
      ? resolveFeedError(feed.error)
      : null;
  const firstFeedPage = feed.data?.pages[0];
  const hasNoFollowedCommunities =
    scope === "following" && (firstFeedPage?.following_count ?? 0) === 0;
  const isInitialFeedLoading =
    !themeOnboarding.ready ||
    adaptive.probing ||
    (!adaptive.active && (feed.isLoading || feed.isPending) && posts.length === 0) ||
    replyTip.isPreparing;
  const showRecommendations =
    (adaptive.active || feed.isSuccess) &&
    !isInitialFeedLoading &&
    !search.trim() &&
    !deferredSearch &&
    !selectedCommunitySlug;
  const recommendations = useCommunityRecommendations(showRecommendations);
  const fetchNextFeedPage = adaptive.active ? adaptive.loadMore : feed.fetchNextPage;
  const hasNextFeedPage = adaptive.active ? adaptive.hasNext : feed.hasNextPage;
  const carouselPositions = useMemo(() => {
    if (!showRecommendations || !recommendations.length) return [];
    // Include the next known carousel even before its contents have been loaded.
    return Array.from({ length: rows.length + (hasNextFeedPage ? 5 : 0) }, (_, index) => index)
      .filter(
        (index) => communityCarouselOffset(index, rows.length, hasNextFeedPage === false) !== null,
      )
      .map((index) => index + 1);
  }, [showRecommendations, recommendations.length, rows.length, hasNextFeedPage]);
  const { containerRef: themeQuestionContainerRef, question: themeQuestion } = useHomeThemeQuestion(
    {
      enabled:
        pathname === "/" &&
        adaptive.active &&
        !isInitialFeedLoading &&
        !selectedCommunitySlug &&
        !isPsychologistUser &&
        !suppressPublishOnboarding,
      videos: adaptive.videos,
      carouselPositions,
    },
  );
  const isFetchingFeed = adaptive.active ? adaptive.loadingMore : feed.isFetching;
  const isFetchingNextFeedPage = adaptive.active ? adaptive.loadingMore : feed.isFetchingNextPage;
  const loadMoreFeedPosts = useCallback(() => {
    if (adaptive.active && adaptive.error) return;
    if (!hasNextFeedPage || isFetchingFeed || isFetchingNextFeedPage) return;

    void fetchNextFeedPage();
  }, [
    adaptive.active,
    adaptive.error,
    fetchNextFeedPage,
    hasNextFeedPage,
    isFetchingFeed,
    isFetchingNextFeedPage,
  ]);
  useCommunityFeedScrollRestoration({
    canLoadMore: Boolean(hasNextFeedPage),
    isLoadingMore: isFetchingNextFeedPage,
    itemCount: rows.length,
    onLoadMore: loadMoreFeedPosts,
    ready: !isInitialFeedLoading && !errorMessage,
  });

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

  const handleSearchOpenChange = (open: boolean) => {
    setSearchOpen(open);
    if (open) {
      setCommunityMenuOpen(false);
      setFilterOpen(false);
    }
  };

  const handleCommunityMenuOpenChange = (open: boolean) => {
    setCommunityMenuOpen(open);
    if (open) {
      setSearchOpen(false);
      setFilterOpen(false);
    }
  };

  const handleFilterOpenChange = (open: boolean) => {
    setFilterOpen(open);
    if (open) {
      setSearchOpen(false);
      setCommunityMenuOpen(false);
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const isScrollingDown = currentScrollY > lastScrollY.current;

      if (currentScrollY < 48) {
        setHeaderHidden(false);
      } else if (Math.abs(currentScrollY - lastScrollY.current) > 8) {
        setHeaderHidden(isScrollingDown);
      }

      lastScrollY.current = currentScrollY;
    };

    lastScrollY.current = window.scrollY;
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const sharePost = async (post: CommunityPost) => {
    if (typeof window === "undefined") return;

    const socialTarget = createLectumSharePostMediaTarget(post);
    await shareLectumTarget(socialTarget ?? createLectumShareLinkTarget(post));
  };

  return (
    <PrivateTemplate
      allowAnonymous
      bottomNavigationCenterAction={{
        ariaLabel: "Criar publicação na comunidade",
        href: createPostHref,
        onClick: (event) => handleCreatePostClick(event, createPostHref),
        scroll: false,
      }}
      contentClassName="lectum-mobile-main-scrollbar-hidden bg-background"
      navigationTheme="solidWhite"
      showHeader
    >
      {themeOnboarding.props ? <ThemeSelectionOnboarding {...themeOnboarding.props} /> : null}
      <section className="mx-auto grid w-full max-w-[430px] grid-cols-1 gap-4 sm:max-w-2xl lg:max-w-[760px]">
        <header
          data-home-feed-header
          className={cn(
            "sticky top-0 z-30 -mx-5 border-b border-border bg-background px-5 py-2.5 transition-[transform,opacity] duration-300 ease-out",
            headerHidden
              ? "pointer-events-none -translate-y-[calc(100%+8px)] opacity-0"
              : "translate-y-0 opacity-100",
          )}
        >
          <div className="mx-auto flex max-w-[430px] items-center gap-2 p-1.5 sm:max-w-2xl lg:max-w-[760px]">
            <FeedSearchMenu
              onOpenChange={handleSearchOpenChange}
              onSearchChange={setSearch}
              open={searchOpen}
              search={search}
            />

            <FeedCommunitySelect
              activeSlug={selectedCommunitySlug}
              communities={communitiesQuery.data ?? []}
              onOpenChange={handleCommunityMenuOpenChange}
              open={communityMenuOpen}
            />

            <FilterMenu
              onScopeChange={setScope}
              open={filterOpen}
              scope={scope}
              setOpen={handleFilterOpenChange}
            />
          </div>
        </header>

        {isPsychologistUser && firstFeedPage?.professional_filters_available !== false ? (
          <CommunityPostSortChips
            showProfessionalOptions
            onChange={setProfessionalSort}
            onPeriodChange={setProfessionalSort}
            periods={sortPeriods}
            value={sort}
          />
        ) : null}

        {isInitialFeedLoading ? (
          <div className="grid min-h-[45vh] place-items-center rounded-[22px] border border-border bg-surface shadow-[var(--lectum-shadow-soft)]">
            <LoadingState label="Carregando feed da comunidade" />
          </div>
        ) : null}

        {errorMessage ? (
          <InlineAlert title="Feed indisponível" variant="error">
            {errorMessage}
            {adaptive.active ? (
              <Button onClick={() => void adaptive.loadMore()} variant="outline">
                Tentar novamente
              </Button>
            ) : null}
          </InlineAlert>
        ) : null}

        {shareFeedback ? (
          <InlineAlert title="Link preparado" variant="success">
            Link do post copiado ou enviado para compartilhamento.
          </InlineAlert>
        ) : null}

        {!isInitialFeedLoading && !errorMessage && rows.length === 0 ? (
          <EmptyState
            action={
              hasNoFollowedCommunities ? (
                <Button asChild variant="outline">
                  <Link href={COMMUNITY_EXPLORE_HREF}>Encontrar comunidades</Link>
                </Button>
              ) : scope === "following" ? null : (
                <Button asChild variant="outline">
                  <Link href={COMMUNITY_EXPLORE_HREF}>Explorar comunidades</Link>
                </Button>
              )
            }
            description={
              hasNoFollowedCommunities
                ? "Siga suas comunidades favoritas para acompanhar conversas, receber apoio e descobrir conteúdos que contribuam para o seu bem-estar."
                : scope === "following"
                  ? "As comunidades que você segue ainda não possuem publicações para este filtro."
                  : "Nenhum destaque publicado para este recorte do feed. Apenas conteúdos publicados aparecem aqui."
            }
            icon={CalendarDays}
            title={
              hasNoFollowedCommunities
                ? "Você ainda não segue nenhuma comunidade"
                : scope === "following"
                  ? "Nenhuma publicação encontrada"
                  : "Nenhum post publicado"
            }
          />
        ) : null}

        {!isInitialFeedLoading && rows.length > 0 ? (
          <ContentVideoScope
            mode="feed"
            selection="featured"
            authoritative={adaptive.active}
            revision={adaptive.active ? adaptive.revision : (feed.data?.pages.length ?? 0)}
            entries={
              adaptive.active ? feedDeliveryEntries(adaptive.videos) : feedVideoEntries(posts)
            }
            hasNextPage={Boolean(hasNextFeedPage)}
            onLoadMore={() => fetchNextFeedPage()}
            onVideoPassed={adaptive.active ? markDistributionObservationFinished : undefined}
          >
            <div ref={themeQuestionContainerRef} className="grid gap-4">
              {rows.map(({ post, presentation, key, exposureId }, index) => {
                const offset = communityCarouselOffset(
                  index,
                  rows.length,
                  hasNextFeedPage === false,
                );
                return (
                  <Fragment key={key}>
                    <div data-theme-feed-position={index + 1}>
                      <FeedObservationBoundary exposureId={exposureId}>
                        {presentation ? (
                          <PresentationFeedCard delivery={presentation} />
                        ) : post ? (
                          <PostCard
                            onShare={sharePost}
                            post={post}
                            replyTipTarget={post.id === replyTip.targetPostId}
                            onOpen={
                              post.id === replyTip.targetPostId ? replyTip.dismiss : undefined
                            }
                          />
                        ) : null}
                      </FeedObservationBoundary>
                    </div>
                    {adaptive.active &&
                    themeQuestion &&
                    themeQuestion?.afterContentId === exposureId ? (
                      <ContextualThemeQuestion
                        key={themeQuestion.key}
                        communityName={themeQuestion.communityName}
                        canShow={themeQuestion.canShow}
                        claim={themeQuestion.claim}
                        onAccept={themeQuestion.onAccept}
                        isCurrent={themeQuestion.isCurrent}
                      />
                    ) : null}
                    {showRecommendations && offset !== null ? (
                      <CommunityRecommendationsCarousel
                        communities={recommendations.slice(
                          offset,
                          offset + COMMUNITIES_PER_CAROUSEL,
                        )}
                      />
                    ) : null}
                  </Fragment>
                );
              })}
            </div>
          </ContentVideoScope>
        ) : null}

        {!adaptive.active &&
        feed.isFetching &&
        !feed.isFetchingNextPage &&
        !isInitialFeedLoading ? (
          <LoadingState label="Atualizando feed" />
        ) : null}

        <InfinitePostLoader
          hasNextPage={Boolean(hasNextFeedPage)}
          isLoading={isFetchingNextFeedPage}
          label="Carregando mais posts"
          onLoadMore={loadMoreFeedPosts}
        />
      </section>

      {replyTip.targetPostId &&
      !suppressPublishOnboarding &&
      !isInitialFeedLoading &&
      !errorMessage &&
      !createPostModalOpen ? (
        <PsychologistReplyOnboarding onDismiss={replyTip.dismiss} />
      ) : null}

      <Link
        aria-label="Criar publicação na comunidade"
        className={COMMUNITY_FLOATING_CREATE_POST_CLASSNAME}
        href={createPostHref}
        onClick={(event) => handleCreatePostClick(event, createPostHref)}
        scroll={false}
        title="Criar publicação"
      >
        <Plus
          className="h-8 w-8 stroke-[2.4] transition group-hover:scale-105"
          aria-hidden="true"
        />
        <span className="sr-only">Criar publicação</span>
      </Link>

      {!suppressPublishOnboarding &&
      !isInitialFeedLoading &&
      !errorMessage &&
      !createPostModalOpen ? (
        <CommunityPublishOnboarding
          createPostHref={createPostHref}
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

      <style>{`
        @keyframes lectum-desktop-create-float {
          0%,
          100% {
            transform: translateY(0);
            box-shadow: 0 18px 36px
              color-mix(in srgb, var(--lectum-primary) 28%, transparent);
          }
          50% {
            transform: translateY(-5px);
            box-shadow: 0 22px 44px
              color-mix(in srgb, var(--lectum-primary) 34%, transparent);
          }
        }
      `}</style>
    </PrivateTemplate>
  );
};
