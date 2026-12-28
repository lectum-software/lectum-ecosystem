"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useWatch } from "react-hook-form";
import {
  useDirectoryPsychologistSearchImpression,
  useDirectoryPsychologists,
  useDirectoryPsychologistVideoWatch,
  useInfiniteDirectoryPsychologists,
} from "@/api/callers/directory";
import type {
  DirectoryPsychologist,
  DirectoryPsychologistsQuery,
} from "@/api/generator/types/directory";
import type { ImportantActionTrackingRequest } from "@/api/req/analytics";
import { getOrCreateAnalyticsIdentity } from "@/components/analytics/storage";
import { usePresentationDelivery } from "@/components/analytics/use-presentation-delivery";
import { hasInternalMeasurementConsent } from "@/components/privacy/internal-measurement";
import { resolvePublicMediaUrl } from "@/utils/media";
import {
  readPsychologistsFeedReturnSnapshot,
  rememberPsychologistsFeedReturnPosition,
  shouldRestorePsychologistsFeedReturnSnapshot,
} from "@/utils/psychologists-feed-return-memory";
import { currentAnalyticsPath, getDisplayMode } from "../modules/directory-url";
import { getPsychologistFeedRealIndex } from "../modules/feed-loop";
import {
  buildActiveFilterChips,
  buildBenefitChips,
  buildDirectoryFilterSearchTrackingItems,
} from "../modules/filter-config";
import { FILTER_DIALOG_CLOSE_DELAY_MS, MOBILE_BOTTOM_NAV_OFFSET } from "../modules/onboarding";
import { filterPsychologistsByName, normalizeFormValues, toQuery } from "../modules/profile-format";
import { PsychologistFilterSearchSuggestions } from "../modules/search-suggestions";
import { resolveDirectoryErrorMessage } from "../modules/viewport";
import { type PsychologistsFilterForm, usePsychologistsFilterForm } from "../use-form";
import { usePsychologistsSetupContext } from "./setup-context";

export const usePsychologistsDirectory = () => {
  const setup = usePsychologistsSetupContext();
  const {
    activePsychologistIndex,
    currentPage,
    feedContainerRef,
    feedLoopCycleCount,
    filterDialogCloseTimerRef,
    filterDialogOpenFrameRef,
    filterModalSearchDraft,
    filterValues,
    importantActionTracking,
    isFiltersOpen,
    isSearchFocused,
    isVideoPlaybackFailed,
    metrics,
    router,
    searchDraft,
    searchImpressionKeysRef,
    searchParamsString,
    setFilterModalSearchDraft,
    setIsFilterSheetOpen,
    setIsFiltersOpen,
  } = setup;

  const returnSnapshot = useMemo(() => {
    const snapshot = readPsychologistsFeedReturnSnapshot(setup.currentUserId ?? null);
    return snapshot && shouldRestorePsychologistsFeedReturnSnapshot(snapshot) ? snapshot : null;
  }, [setup.currentUserId]);

  const deferredFilterModalSearchDraft = useDeferredValue(filterModalSearchDraft);

  const liveFilterValues = useMemo(
    () =>
      isFiltersOpen
        ? normalizeFormValues({
            ...filterValues,
            search: deferredFilterModalSearchDraft,
          })
        : filterValues,
    [deferredFilterModalSearchDraft, filterValues, isFiltersOpen],
  );

  const query = useMemo(
    () => toQuery(liveFilterValues, isFiltersOpen ? 1 : currentPage),
    [currentPage, isFiltersOpen, liveFilterValues],
  );

  const directory = useInfiniteDirectoryPsychologists(query);
  const {
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading: isDirectoryLoading,
  } = directory;

  const deferredSearchDraft = useDeferredValue(searchDraft);

  const suggestionSearch = deferredSearchDraft.trim();

  const shouldFetchSearchSuggestions = isSearchFocused && suggestionSearch.length >= 2;

  const suggestionQuery = useMemo<DirectoryPsychologistsQuery>(
    () => ({
      limit: 8,
      page: 1,
      search: suggestionSearch || undefined,
    }),
    [suggestionSearch],
  );

  const searchSuggestionsDirectory = useDirectoryPsychologists(
    suggestionQuery,
    shouldFetchSearchSuggestions,
  );

  const filterSuggestionSearch = deferredFilterModalSearchDraft.trim();

  const shouldFetchFilterSuggestions = isFiltersOpen && filterSuggestionSearch.length >= 2;

  const filterSuggestionQuery = useMemo<DirectoryPsychologistsQuery>(
    () => ({
      limit: 8,
      page: 1,
      search: filterSuggestionSearch || undefined,
    }),
    [filterSuggestionSearch],
  );

  const filterSuggestionsDirectory = useDirectoryPsychologists(
    filterSuggestionQuery,
    shouldFetchFilterSuggestions,
  );

  const response = useMemo(() => {
    const pages = directory.data?.pages;
    const firstPage = pages?.[0];
    if (!firstPage) return undefined;

    const seenIds = new Set<string>();
    const data = pages.flatMap((page) =>
      page.data.filter((psychologist) => {
        if (seenIds.has(psychologist.id)) return false;
        seenIds.add(psychologist.id);
        return true;
      }),
    );
    const lastPage = pages[pages.length - 1] ?? firstPage;

    return {
      ...lastPage,
      data,
      filters: firstPage.filters,
    };
  }, [directory.data]);

  const psychologists = useMemo(() => response?.data ?? [], [response?.data]);

  const hasMorePsychologistPages = Boolean(hasNextPage);

  const canLoopPsychologistsFeed = !hasMorePsychologistPages && !isFetchingNextPage;

  const featuredPsychologistListIndex = getPsychologistFeedRealIndex(
    activePsychologistIndex,
    psychologists.length,
  );

  const featuredPsychologist = psychologists[featuredPsychologistListIndex];

  const backgroundVideoSrc = resolvePublicMediaUrl(featuredPsychologist?.video_url);

  const shouldLoadReturnPages = Boolean(
    returnSnapshot &&
      shouldRestorePsychologistsFeedReturnSnapshot(returnSnapshot) &&
      hasNextPage &&
      !directory.isError &&
      !psychologists.some((item) => item.id === returnSnapshot.psychologistId),
  );
  const shouldShowVideo =
    Boolean(backgroundVideoSrc) && !isVideoPlaybackFailed && !shouldLoadReturnPages;

  const isMobileSearchFocusMode = isSearchFocused && !metrics.isDesktopLayout;

  const activeVideoSource = shouldShowVideo ? backgroundVideoSrc : null;

  const featuredBio = featuredPsychologist?.headline?.trim() || "";

  const featuredBenefitChipsCount = buildBenefitChips(featuredPsychologist).length;

  const featuredPsychologistId = featuredPsychologist?.id;

  const featuredPsychologistExplorePosition = featuredPsychologistId
    ? featuredPsychologistListIndex + 1
    : null;

  const activeVideoResetKey = featuredPsychologistId
    ? `${featuredPsychologistId}:${activeVideoSource ?? ""}`
    : null;

  const { mutate: trackFeaturedVideoWatch } = useDirectoryPsychologistVideoWatch(
    featuredPsychologistId ?? "",
  );

  const { mutate: trackSearchResultImpression } = useDirectoryPsychologistSearchImpression();

  const handleFilterSearchChange = useCallback(
    (value: string) => {
      setFilterModalSearchDraft(value);
    },
    [setFilterModalSearchDraft],
  );

  const filterSuggestionItems = useMemo(
    () => filterPsychologistsByName(filterSuggestionsDirectory.data?.data, filterModalSearchDraft),
    [filterModalSearchDraft, filterSuggestionsDirectory.data?.data],
  );

  const cancelFilterDialogMotion = useCallback(() => {
    if (filterDialogCloseTimerRef.current) {
      window.clearTimeout(filterDialogCloseTimerRef.current);
      filterDialogCloseTimerRef.current = null;
    }

    if (filterDialogOpenFrameRef.current) {
      window.cancelAnimationFrame(filterDialogOpenFrameRef.current);
      filterDialogOpenFrameRef.current = null;
    }
  }, [filterDialogCloseTimerRef, filterDialogOpenFrameRef]);

  useEffect(() => cancelFilterDialogMotion, [cancelFilterDialogMotion]);

  const openFilterDialogWithMotion = useCallback(() => {
    cancelFilterDialogMotion();

    setIsFilterSheetOpen(false);
    setIsFiltersOpen(true);

    filterDialogOpenFrameRef.current = window.requestAnimationFrame(() => {
      setIsFilterSheetOpen(true);
      filterDialogOpenFrameRef.current = null;
    });
  }, [cancelFilterDialogMotion, filterDialogOpenFrameRef, setIsFilterSheetOpen, setIsFiltersOpen]);

  const closeFilterDialogWithMotion = useCallback(() => {
    cancelFilterDialogMotion();

    setIsFilterSheetOpen(false);

    filterDialogCloseTimerRef.current = window.setTimeout(() => {
      setIsFiltersOpen(false);
      filterDialogCloseTimerRef.current = null;
    }, FILTER_DIALOG_CLOSE_DELAY_MS);
  }, [cancelFilterDialogMotion, filterDialogCloseTimerRef, setIsFilterSheetOpen, setIsFiltersOpen]);

  const handleFilterSuggestionSelect = useCallback(
    (psychologist: DirectoryPsychologist) => {
      rememberPsychologistsFeedReturnPosition({
        userId: setup.currentUserId ?? null,
        activeIndex: activePsychologistIndex,
        feedLoopCycleCount,
        psychologistId: psychologist.id,
        scrollTop: feedContainerRef.current?.scrollTop ?? 0,
      });
      setFilterModalSearchDraft("");
      closeFilterDialogWithMotion();
      router.push(`/psicologos/${psychologist.id}`);
    },
    [
      activePsychologistIndex,
      closeFilterDialogWithMotion,
      setup.currentUserId,
      feedContainerRef,
      feedLoopCycleCount,
      router,
      setFilterModalSearchDraft,
    ],
  );

  const filterSearchSuggestionsSlot = useMemo(() => {
    if (filterModalSearchDraft.trim().length < 2) return null;

    return (
      <PsychologistFilterSearchSuggestions
        isLoading={filterSuggestionsDirectory.isFetching}
        items={filterSuggestionItems}
        onSelect={handleFilterSuggestionSelect}
      />
    );
  }, [
    filterModalSearchDraft,
    filterSuggestionItems,
    filterSuggestionsDirectory.isFetching,
    handleFilterSuggestionSelect,
  ]);

  const trackPresentationVideoAction = useCallback(
    (
      actionType: ImportantActionTrackingRequest["action_type"],
      psychologistId: string,
      originPath = currentAnalyticsPath(),
    ) => {
      if (!hasInternalMeasurementConsent()) return;
      const analyticsIdentity = getOrCreateAnalyticsIdentity();
      if (!analyticsIdentity) return;

      void importantActionTracking
        .mutateAsync({
          action_type: actionType,
          measurement_allowed: true,
          display_mode: getDisplayMode(),
          occurred_at: new Date().toISOString(),
          page_kind: "psychologists",
          path: originPath,
          session_id: analyticsIdentity.sessionId,
          target_id: psychologistId,
          target_type: "psychologist",
          visitor_id: analyticsIdentity.visitorId,
        })
        .catch(() => {
          // O rastreamento não deve bloquear a navegação ou a interação do vídeo.
        });
    },
    [importantActionTracking],
  );

  const trackDirectoryFilterSearch = useCallback(
    (values: PsychologistsFilterForm) => {
      const trackingItems = buildDirectoryFilterSearchTrackingItems(values);
      if (trackingItems.length === 0) return;

      if (!hasInternalMeasurementConsent()) return;
      const analyticsIdentity = getOrCreateAnalyticsIdentity();
      if (!analyticsIdentity) return;

      const basePayload = {
        action_type: "psychologist_directory_filter_search" as const,
        measurement_allowed: true,
        display_mode: getDisplayMode(),
        occurred_at: new Date().toISOString(),
        page_kind: "psychologists",
        path: currentAnalyticsPath(),
        session_id: analyticsIdentity.sessionId,
        visitor_id: analyticsIdentity.visitorId,
      };

      for (const item of trackingItems) {
        void importantActionTracking
          .mutateAsync({
            ...basePayload,
            target_id: item.targetId,
            target_type: item.targetType,
          })
          .catch(() => {
            // O rastreamento não deve bloquear a aplicação dos filtros.
          });
      }
    },
    [importantActionTracking],
  );

  const filters = usePsychologistsFilterForm({
    filters: response?.filters,
    loading: directory.isLoading || directory.isFetching,
    onSearchChange: handleFilterSearchChange,
    searchSuggestionsSlot: filterSearchSuggestionsSlot,
    values: filterValues,
  });

  const filterDraft = useWatch({ control: filters.hook.control });
  const hasFilterCountCriteria = Object.values(normalizeFormValues(filterDraft)).some(Boolean);
  const filterCountQueryKey = JSON.stringify({
    ...toQuery(normalizeFormValues(filterDraft), 1),
    limit: 1,
  });
  const [settledFilterCountQueryKey, setSettledFilterCountQueryKey] = useState(filterCountQueryKey);

  useEffect(() => {
    if (!isFiltersOpen) return;
    const timer = window.setTimeout(() => setSettledFilterCountQueryKey(filterCountQueryKey), 300);
    return () => window.clearTimeout(timer);
  }, [filterCountQueryKey, isFiltersOpen]);

  const filterCountQuery = useMemo<DirectoryPsychologistsQuery>(
    () => JSON.parse(settledFilterCountQueryKey),
    [settledFilterCountQueryKey],
  );
  const isFilterCountSettled = filterCountQueryKey === settledFilterCountQueryKey;
  const filterCountDirectory = useDirectoryPsychologists(
    filterCountQuery,
    isFiltersOpen && hasFilterCountCriteria && isFilterCountSettled,
  );
  const isFilterCountLoading =
    hasFilterCountCriteria &&
    (!isFilterCountSettled || filterCountDirectory.isPending || filterCountDirectory.isFetching);
  const filterResultCount =
    isFiltersOpen &&
    hasFilterCountCriteria &&
    !isFilterCountLoading &&
    !filterCountDirectory.isError
      ? filterCountDirectory.data?.count
      : undefined;

  const errorMessage = directory.isError ? resolveDirectoryErrorMessage(directory.error) : null;

  const hasSelectedSearchFilters =
    Boolean(filterValues.specialty) ||
    Boolean(filterValues.service) ||
    Boolean(filterValues.modality) ||
    Boolean(filterValues.approach) ||
    Boolean(filterValues.target_audience) ||
    Boolean(filterValues.state) ||
    Boolean(filterValues.city) ||
    Boolean(filterValues.gender) ||
    Boolean(filterValues.race_color) ||
    Boolean(filterValues.religion) ||
    Boolean(filterValues.language) ||
    Boolean(filterValues.more_experienced) ||
    Boolean(filterValues.discount_first_session) ||
    Boolean(filterValues.accepts_insurance) ||
    Boolean(filterValues.social_value) ||
    Boolean(filterValues.available_today) ||
    Boolean(filterValues.verified);

  const hasActiveFilters = Boolean(filterValues.search?.trim()) || hasSelectedSearchFilters;

  const activeFilterChips = useMemo(
    () => buildActiveFilterChips(filterValues, response?.filters),
    [filterValues, response?.filters],
  );

  const showInitialLoading = (isDirectoryLoading && !response) || shouldLoadReturnPages;
  useEffect(() => {
    if (shouldLoadReturnPages && !isFetchingNextPage) void fetchNextPage().catch(() => undefined);
  }, [fetchNextPage, isFetchingNextPage, shouldLoadReturnPages]);

  useEffect(() => {
    if (showInitialLoading || isFetchingNextPage || !hasNextPage || psychologists.length === 0) {
      return;
    }

    const remainingItems = psychologists.length - featuredPsychologistListIndex - 1;
    if (remainingItems > 5) return;

    void fetchNextPage();
  }, [
    fetchNextPage,
    featuredPsychologistListIndex,
    hasNextPage,
    isFetchingNextPage,
    psychologists.length,
    showInitialLoading,
  ]);

  useEffect(() => {
    if (
      !hasSelectedSearchFilters ||
      showInitialLoading ||
      directory.isFetching ||
      errorMessage ||
      !featuredPsychologistId
    ) {
      return;
    }

    const impressionKey = `${searchParamsString || "default"}:${featuredPsychologistId}:${
      featuredPsychologistExplorePosition ?? "sem-posicao"
    }`;
    if (searchImpressionKeysRef.current.has(impressionKey)) return;

    searchImpressionKeysRef.current.add(impressionKey);
    trackSearchResultImpression({
      id: featuredPsychologistId,
      path: currentAnalyticsPath(),
      position: featuredPsychologistExplorePosition,
    });
  }, [
    directory.isFetching,
    errorMessage,
    featuredPsychologistId,
    featuredPsychologistExplorePosition,
    hasSelectedSearchFilters,
    searchParamsString,
    showInitialLoading,
    trackSearchResultImpression,
    searchImpressionKeysRef,
  ]);

  const canSwipeBetweenPsychologists = psychologists.length > 1;

  const infoSectionBottom = metrics.isDesktopLayout
    ? `${metrics.bioBottomOffset}px`
    : `calc(${MOBILE_BOTTOM_NAV_OFFSET} + ${metrics.bioBottomOffset}px)`;

  const searchSuggestionItems = useMemo(
    () => filterPsychologistsByName(searchSuggestionsDirectory.data?.data, searchDraft, 5),
    [searchDraft, searchSuggestionsDirectory.data?.data],
  );

  const shouldRenderSearchSuggestions =
    isSearchFocused &&
    searchDraft.trim().length >= 2 &&
    (searchSuggestionsDirectory.isFetching || searchSuggestionItems.length > 0);

  const presentationDelivery = usePresentationDelivery({
    professionalId: featuredPsychologistId ?? "",
    mediaUrl: activeVideoSource,
    surface: "directory",
    active: Boolean(featuredPsychologistId && shouldShowVideo),
  });

  return {
    presentationDelivery,
    fetchNextPage,
    hasMorePsychologistPages,
    isFetchingNextPage,
    activeFilterChips,
    activeVideoResetKey,
    activeVideoSource,
    canSwipeBetweenPsychologists,
    canLoopPsychologistsFeed,
    closeFilterDialogWithMotion,
    errorMessage,
    featuredBenefitChipsCount,
    featuredBio,
    featuredPsychologist,
    featuredPsychologistId,
    filters,
    filterResultCount,
    hasFilterCountCriteria,
    isFilterCountLoading,
    hasActiveFilters,
    infoSectionBottom,
    isMobileSearchFocusMode,
    openFilterDialogWithMotion,
    psychologists,
    searchSuggestionItems,
    searchSuggestionsDirectory,
    shouldRenderSearchSuggestions,
    shouldShowVideo,
    showInitialLoading,
    trackDirectoryFilterSearch,
    trackFeaturedVideoWatch,
    trackPresentationVideoAction,
  };
};

export type PsychologistsDirectory = ReturnType<typeof usePsychologistsDirectory>;
