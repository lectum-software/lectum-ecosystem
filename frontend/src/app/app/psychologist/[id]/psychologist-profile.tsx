"use client";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { type ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useImportantActionTracking } from "@/api/callers/analytics";
import {
  useDirectoryPsychologist,
  useDirectoryPsychologistProfileView,
  useInfiniteDirectoryPsychologistPosts,
  useInfiniteDirectoryPsychologistReviews,
} from "@/api/callers/directory";
import { usePatient } from "@/api/callers/patient";
import { usePsychologistFreeProfile } from "@/api/callers/psychologist-free-profile";
import type {
  DirectoryPsychologistProfile,
  DirectoryReviewSummary,
} from "@/api/generator/types/directory";
import type { PostListPost } from "@/api/generator/types/posts";
import type { ImportantActionTrackingRequest } from "@/api/req/analytics";
import { buildProfilePreview } from "@/app/app/professional/profile/setup/modules/profile-preview";
import { getDefaultValues } from "@/app/app/professional/profile/setup/use-form";
import { getOrCreateAnalyticsIdentity } from "@/components/analytics/storage";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";
import { hasInternalMeasurementConsent } from "@/components/privacy/internal-measurement";
import { PublicTestimonials as ReviewsTab } from "@/components/reviews/public-testimonials";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingState } from "@/components/ui/loading-state";
import { useAppSelector } from "@/hooks/redux";
import { useLectumShareDialog } from "@/hooks/use-lectum-share-dialog";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import {
  createLectumShareLinkTarget,
  createLectumSharePostMediaTarget,
  createLectumShareTargetFromHighlightedReply,
} from "@/utils/lectum-share-target";
import { navigateBackWithFallback } from "@/utils/navigation-history";
import { navigateBackToPersistedOrigin } from "@/utils/persisted-origin-navigation";
import { getRememberedPsychologistsFeedHref } from "@/utils/psychologists-feed-return-memory";
import { AboutTab } from "./components/about";
import profileContentStyles from "./components/profile-content.module.css";
import { ProfileHeader } from "./components/profile-header";
import { ProfileTabs } from "./components/profile-tabs";
import { PostsTab } from "./components/publications";
import { updateProfileSearchParams } from "./modules/profile-tab-navigation";
import {
  currentAnalyticsPath,
  EMPTY_PUBLICATIONS_SUMMARY,
  flattenProfilePublicationPages,
  flattenProfileReviewPages,
  getDisplayMode,
  getProfilePublicationReplyId,
  normalizeTab,
  PAGE_LIMIT,
  type ProfileTab,
  type ProfileTabNavigationOptions,
  profilePublicationHref,
  resolveErrorMessage,
  scrollProfileContentIntoView,
} from "./modules/support";

const PreviewShell = ({ children }: ComponentProps<typeof PrivateTemplate>) => <>{children}</>;

export const PsychologistProfileLogic = ({
  previewProfile,
  onPreviewClose,
}: {
  previewProfile?: DirectoryPsychologistProfile;
  onPreviewClose?: () => void;
} = {}) => {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const [shareFeedback, setShareFeedback] = useState(false);
  const [pendingScrollTab, setPendingScrollTab] = useState<ProfileTab | null>(null);
  const trackedProfileViewRef = useRef<string | null>(null);
  const trackedTabOpenRef = useRef<string | null>(null);
  const currentUser = useAppSelector((state) => state.user);
  const conversion = useProgressiveConversion();
  const id = previewProfile?.id ?? params.id;
  const canInspectInactiveOwnProfile = currentUser?.role === "psicologo" && currentUser.id === id;
  const ownFreeProfile = usePsychologistFreeProfile({
    enabled: Boolean(canInspectInactiveOwnProfile && !previewProfile),
  });

  const urlParams = useMemo(() => new URLSearchParams(searchParamsString), [searchParamsString]);
  const [previewTab, setPreviewTab] = useState<ProfileTab>("geral");
  const activeTab = previewProfile ? previewTab : normalizeTab(urlParams.get("tab"));
  useEffect(() => {
    if (previewProfile || urlParams.get("tab") !== "avaliacoes") return;
    updateProfileSearchParams((next) => next.set("tab", "depoimentos"));
  }, [urlParams, previewProfile]);
  const infiniteListQuery = useMemo(() => ({ limit: PAGE_LIMIT }), []);

  const profileQuery = useDirectoryPsychologist(id, !previewProfile);
  const { mutate: trackProfileView } = useDirectoryPsychologistProfileView(id);
  const importantActionTracking = useImportantActionTracking();
  const { shareLectumTarget } = useLectumShareDialog({
    onShared: () => {
      setShareFeedback(true);
      window.setTimeout(() => setShareFeedback(false), 2500);
    },
  });
  const ownPreview =
    canInspectInactiveOwnProfile &&
    ownFreeProfile.profile.data &&
    (profileQuery.isError || !ownFreeProfile.profile.data.activation.active)
      ? buildProfilePreview(
          ownFreeProfile.profile.data,
          getDefaultValues(ownFreeProfile.profile.data),
          {},
          profileQuery.data,
        )
      : undefined;
  const profile = previewProfile ?? ownPreview ?? profileQuery.data;
  const isReadOnly = profile?.read_only === true || profile?.private_preview === true;
  const loadedProfileId = profile?.id;
  const isViewingLoadedOwnProfile = Boolean(
    currentUser?.id && profile?.id && currentUser.id === profile.id,
  );
  const shouldHidePublicReviews = profile?.reviews_publicly_visible === false;
  const publications = useInfiniteDirectoryPsychologistPosts(
    id,
    infiniteListQuery,
    Boolean(profile),
  );
  const profileReviews = useInfiniteDirectoryPsychologistReviews(
    id,
    infiniteListQuery,
    activeTab === "avaliacoes" && Boolean(profile) && !shouldHidePublicReviews,
  );
  const { favoritePsychologist, unfavoritePsychologist } = usePatient({ enableProfile: false });
  const publicationItems = useMemo(
    () => flattenProfilePublicationPages(publications.data?.pages),
    [publications.data?.pages],
  );
  const reviewItems = useMemo(
    () => flattenProfileReviewPages(profileReviews.data?.pages),
    [profileReviews.data?.pages],
  );
  const firstPublicationPage = publications.data?.pages[0];
  const firstReviewPage = profileReviews.data?.pages[0];
  const {
    fetchNextPage: fetchNextPublicationsPage,
    hasNextPage: hasNextPublicationsPage,
    isFetching: isFetchingPublications,
    isFetchingNextPage: isFetchingNextPublicationsPage,
  } = publications;
  const {
    fetchNextPage: fetchNextReviewsPage,
    hasNextPage: hasNextReviewsPage,
    isFetching: isFetchingReviews,
    isFetchingNextPage: isFetchingNextReviewsPage,
  } = profileReviews;
  const loadMorePublications = useCallback(() => {
    if (!hasNextPublicationsPage || isFetchingPublications || isFetchingNextPublicationsPage) {
      return;
    }

    void fetchNextPublicationsPage();
  }, [
    fetchNextPublicationsPage,
    hasNextPublicationsPage,
    isFetchingNextPublicationsPage,
    isFetchingPublications,
  ]);
  const loadMoreReviews = useCallback(() => {
    if (!hasNextReviewsPage || isFetchingReviews || isFetchingNextReviewsPage) {
      return;
    }

    void fetchNextReviewsPage();
  }, [fetchNextReviewsPage, hasNextReviewsPage, isFetchingNextReviewsPage, isFetchingReviews]);

  useEffect(() => {
    if (isReadOnly || !loadedProfileId || loadedProfileId !== id) return;
    if (trackedProfileViewRef.current === loadedProfileId) return;

    trackedProfileViewRef.current = loadedProfileId;
    trackProfileView();
  }, [id, isReadOnly, loadedProfileId, trackProfileView]);

  const trackProfileTabOpen = useCallback(
    (tab: Extract<ProfileTab, "avaliacoes" | "publicacoes">) => {
      if (isReadOnly || !loadedProfileId || loadedProfileId !== id) return;
      if (currentUser?.id === loadedProfileId) return;

      if (!hasInternalMeasurementConsent()) return;
      const analyticsIdentity = getOrCreateAnalyticsIdentity();
      if (!analyticsIdentity) return;

      const actionType: ImportantActionTrackingRequest["action_type"] =
        tab === "publicacoes"
          ? "psychologist_profile_publications_tab_open"
          : "psychologist_profile_reviews_tab_open";

      void importantActionTracking
        .mutateAsync({
          action_type: actionType,
          measurement_allowed: true,
          display_mode: getDisplayMode(),
          occurred_at: new Date().toISOString(),
          page_kind: "psychologist_profile",
          path: currentAnalyticsPath(),
          session_id: analyticsIdentity.sessionId,
          target_id: loadedProfileId,
          target_type: "psychologist",
          visitor_id: analyticsIdentity.visitorId,
        })
        .catch(() => {
          // O rastreamento não deve bloquear a navegação entre abas do perfil.
        });
    },
    [currentUser?.id, id, importantActionTracking, isReadOnly, loadedProfileId],
  );

  useEffect(() => {
    if (activeTab !== "publicacoes" && activeTab !== "avaliacoes") {
      trackedTabOpenRef.current = loadedProfileId ? `${loadedProfileId}:geral` : null;
      return;
    }

    if (!loadedProfileId || loadedProfileId !== id) return;

    const trackingKey = `${loadedProfileId}:${activeTab}`;
    if (trackedTabOpenRef.current === trackingKey) return;

    trackedTabOpenRef.current = trackingKey;
    trackProfileTabOpen(activeTab);
  }, [activeTab, id, loadedProfileId, trackProfileTabOpen]);

  const setActiveTab = useCallback(
    (tab: ProfileTab, options?: ProfileTabNavigationOptions) => {
      if (previewProfile) {
        setPreviewTab(tab);
        return;
      }
      if (tab === activeTab) {
        setPendingScrollTab(null);
        return;
      }

      if (options?.scrollToContentTop) {
        setPendingScrollTab(tab);
      } else {
        setPendingScrollTab(null);
      }

      updateProfileSearchParams((next) => {
        if (tab === "geral") next.delete("tab");
        else next.set("tab", tab === "avaliacoes" ? "depoimentos" : tab);
        next.delete("postsPage");
        next.delete("reviewsPage");
      }, options?.history ?? "replace");
    },
    [activeTab, previewProfile],
  );

  useEffect(() => {
    if (!pendingScrollTab) return;
    if (activeTab !== pendingScrollTab) return;
    if (typeof window === "undefined") return;

    const targetIsReady =
      pendingScrollTab === "publicacoes"
        ? !publications.isLoading
        : pendingScrollTab === "avaliacoes"
          ? !profileReviews.isLoading
          : true;

    if (!targetIsReady) return;

    let firstFrame = 0;
    let secondFrame = 0;

    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        scrollProfileContentIntoView();
        setPendingScrollTab(null);
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [activeTab, pendingScrollTab, profileReviews.isLoading, publications.isLoading]);

  const toggleFavorite = () => {
    if (!profile || isReadOnly) return;
    if (currentUser?.id && currentUser.id === profile.id) return;

    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_favorito", {
        intent: {
          payload: {
            psychologistId: profile.id,
          },
          type: "favorite_psychologist",
        },
      });
      return;
    }

    if (profile.favorited) {
      unfavoritePsychologist.mutate(profile.id);
      return;
    }

    favoritePsychologist.mutate(captureFavoriteAction(profile.id));
  };

  useEffect(() => {
    if (!conversion.isAuthenticated || !profile || isReadOnly) return;

    const intent = conversion.consumePendingIntent(
      (candidate) =>
        candidate.type === "favorite_psychologist" &&
        String(candidate.payload?.psychologistId ?? "") === profile.id,
    );
    const psychologistId = String(intent?.payload?.psychologistId ?? "");

    if (!psychologistId || psychologistId !== profile.id || profile.favorited) return;
    if (currentUser?.id && currentUser.id === profile.id) return;

    favoritePsychologist.mutate(captureFavoriteAction(profile.id));
  }, [conversion, currentUser?.id, favoritePsychologist, isReadOnly, profile]);

  const shareProfile = async () => {
    if (profile?.private_preview) return;
    if (typeof window === "undefined") return;

    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({ title: "Perfil profissional Lectum", url });
      } else {
        await navigator.clipboard.writeText(url);
      }

      setShareFeedback(true);
      window.setTimeout(() => setShareFeedback(false), 2500);
    } catch {
      setShareFeedback(false);
    }
  };

  const sharePost = async (post: PostListPost) => {
    if (typeof window === "undefined") return;

    const relativeUrl = profilePublicationHref(post);
    const replyId = getProfilePublicationReplyId(post);
    const socialTarget = replyId
      ? createLectumShareTargetFromHighlightedReply(post)
      : createLectumSharePostMediaTarget(post, { relativeUrl });
    if (socialTarget) {
      await shareLectumTarget(socialTarget);
      return;
    }

    await shareLectumTarget(
      createLectumShareLinkTarget(post, {
        relativeUrl,
        replyId,
        title: post.title,
      }),
    );
  };

  const goBack = () => {
    if (onPreviewClose) return onPreviewClose();
    navigateBackWithFallback(router, getRememberedPsychologistsFeedHref(id) ?? "/psicologos");
  };

  const goBackToPersistedOrigin = () => {
    navigateBackToPersistedOrigin(router, "/psicologos");
  };

  const goToProfileEdit = () => {
    if (onPreviewClose) return onPreviewClose();
    router.push("/app/profissional/perfil/configurar");
  };

  const favoritePendingId =
    favoritePsychologist.isPending && favoritePsychologist.variables
      ? favoritePsychologist.variables.id
      : unfavoritePsychologist.isPending && typeof unfavoritePsychologist.variables === "string"
        ? unfavoritePsychologist.variables
        : null;
  const isCheckingInactiveOwnProfile =
    profileQuery.isError &&
    Boolean(canInspectInactiveOwnProfile) &&
    ownFreeProfile.profile.isLoading;
  const showInitialLoading = (profileQuery.isLoading && !profile) || isCheckingInactiveOwnProfile;
  const profileErrorMessage =
    profileQuery.isError && !profile
      ? resolveErrorMessage(profileQuery.error, "Não foi possível carregar o perfil profissional.")
      : null;
  const isViewingOwnProfile = isViewingLoadedOwnProfile;
  const canEditProfile = currentUser?.role === "psicologo" && isViewingOwnProfile;
  const canInteractWithPosts = !isReadOnly && Boolean(currentUser?.id);
  const canReviewProfile = !isReadOnly && !isViewingOwnProfile;
  const favoriteDisabledReason = isReadOnly
    ? "Perfil público somente leitura"
    : isViewingOwnProfile
      ? "Você não pode favoritar o próprio perfil"
      : null;
  const canFavoriteProfile = !favoriteDisabledReason;

  const emptySummary = useMemo<DirectoryReviewSummary>(
    () => ({
      rating_avg: profile?.rating_avg ?? 0,
      rating_count: profile?.rating_count ?? 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    }),
    [profile?.rating_avg, profile?.rating_count],
  );

  const Shell = previewProfile ? PreviewShell : PrivateTemplate;
  return (
    <Shell
      allowAnonymous
      contentClassName="!pt-0 bg-background sm:!pt-0"
      desktopSidebarDefaultCollapsed
      showNavigation
      showMobileNavigation={false}
    >
      {profile?.private_preview && profile.preview_hidden ? (
        <div
          className="sticky top-0 z-40 flex min-h-12 w-full items-center justify-center bg-danger px-4 py-3 text-center text-sm font-bold text-primary-foreground"
          role="status"
        >
          Seu perfil não está visível para pacientes.
        </div>
      ) : null}
      <div
        className={
          previewProfile ? "overflow-x-clip bg-background" : "-mx-5 overflow-x-clip bg-background"
        }
        style={
          profile?.private_preview && profile.preview_hidden
            ? ({ "--profile-preview-banner-height": "48px" } as import("react").CSSProperties)
            : undefined
        }
      >
        <section className="mx-auto grid w-screen max-w-[430px] bg-background sm:max-w-[430px] lg:max-w-[760px]">
          <div className="grid gap-0 pb-10">
            {shareFeedback ? (
              <div className="mx-3 pt-3">
                <InlineAlert title="Link copiado" variant="success">
                  Compartilhamento preparado com o link público seguro deste perfil.
                </InlineAlert>
              </div>
            ) : null}

            {showInitialLoading ? (
              <div className="grid min-h-[45vh] place-items-center bg-background">
                <LoadingState label="Carregando perfil profissional" />
              </div>
            ) : null}

            {!showInitialLoading && profileErrorMessage ? (
              <div className="mx-3 grid gap-4 bg-background px-0 py-8">
                <InlineAlert title="Perfil indisponível" variant="error">
                  {profileErrorMessage}
                </InlineAlert>
                <Button onClick={goBackToPersistedOrigin} type="button" variant="outline">
                  Voltar à página anterior
                </Button>
              </div>
            ) : null}

            {!showInitialLoading && !profileErrorMessage && profile ? (
              <>
                {profile.read_only ? (
                  <p className="px-4 py-2 text-center text-xs text-muted" role="status">
                    Prévia pública · somente leitura
                  </p>
                ) : null}
                <ProfileHeader
                  key={profile.id}
                  canFavorite={canFavoriteProfile}
                  canEditProfile={canEditProfile}
                  favoriteDisabledReason={favoriteDisabledReason}
                  favoritePending={favoritePendingId === profile.id}
                  onBack={goBack}
                  onEditProfile={goToProfileEdit}
                  onShareProfile={shareProfile}
                  onToggleFavorite={toggleFavorite}
                  profile={profile}
                />

                <ProfileTabs
                  activeTab={activeTab}
                  onTabChange={(tab) =>
                    setActiveTab(tab, {
                      scrollToContentTop:
                        (document.querySelector("[data-profile-hero]")?.getBoundingClientRect()
                          .bottom ?? 0) < 0,
                    })
                  }
                  publicationCount={firstPublicationPage?.count}
                  reviewCount={
                    shouldHidePublicReviews
                      ? 0
                      : (firstReviewPage?.summary.rating_count ?? profile.rating_count)
                  }
                />

                <div
                  className={profileContentStyles.panel}
                  key={activeTab}
                  id="profile-content"
                  role="tabpanel"
                  aria-labelledby={`profile-tab-${activeTab}`}
                >
                  {activeTab === "geral" ? <AboutTab profile={profile} /> : null}
                  {activeTab === "publicacoes" ? (
                    <PostsTab
                      readOnly={isReadOnly}
                      canInteract={canInteractWithPosts}
                      error={publications.error}
                      hasNextPage={Boolean(publications.hasNextPage)}
                      isError={publications.isError}
                      isFetching={publications.isFetching}
                      isFetchingNextPage={publications.isFetchingNextPage}
                      isLoading={publications.isLoading}
                      onLoadMore={loadMorePublications}
                      onShare={sharePost}
                      posts={publicationItems}
                      summary={firstPublicationPage?.summary ?? EMPTY_PUBLICATIONS_SUMMARY}
                    />
                  ) : null}
                  {activeTab === "avaliacoes" ? (
                    <ReviewsTab
                      onRetry={() => void profileReviews.refetch()}
                      readOnly={isReadOnly}
                      showOwnReviewsLink={
                        conversion.isAuthenticated && canEditProfile && !shouldHidePublicReviews
                      }
                      showPublicReviewsUnavailable={shouldHidePublicReviews}
                      canReviewProfile={canReviewProfile}
                      error={profileReviews.error}
                      hasNextPage={Boolean(profileReviews.hasNextPage)}
                      isError={profileReviews.isError}
                      isFetching={profileReviews.isFetching}
                      isFetchingNextPage={profileReviews.isFetchingNextPage}
                      isLoading={profileReviews.isLoading}
                      onLoadMore={loadMoreReviews}
                      profileId={profile.id}
                      reviews={reviewItems}
                      summary={firstReviewPage?.summary ?? emptySummary}
                    />
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        </section>
      </div>
    </Shell>
  );
};

import { captureFavoriteAction } from "@/api/req/patient";
