"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { CSSProperties, MouseEvent as ReactMouseEvent } from "react";
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import keys from "@/api/cache/keys";
import { useAuth } from "@/api/callers/auth";
import { useUnreadNotificationStatus } from "@/api/callers/notification";
import { getPsychologistBillingCurrent } from "@/api/req/psychologist-billing";
import { WhatsappWeekPrompt } from "@/components/analytics/whatsapp-week-prompt";
import { RestrictedAreaState } from "@/components/auth/restricted-area-state";
import { ContentVideoHost } from "@/components/community/content-video-host";
import { FollowBeforePublishDialog } from "@/components/community/follow-before-publish";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";
import { LegalAcceptanceRequest } from "@/components/legal/acceptance-request";
import { canPromptLegalOnPath } from "@/components/legal/policy";
import { CourtesyExpiryBanner } from "@/components/notifications/courtesy-expiry-banner";
import { useVerificationVideo } from "@/components/notifications/use-verification-video";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingState } from "@/components/ui/loading-state";
import { Logo, LogoIcon } from "@/components/ui/logo";
import { PageShell } from "@/components/ui/page-shell";
import { useSignOut } from "@/hooks/cookies/signout";
import { NotificationManager } from "@/hooks/notification";
import { useAppDispatch, useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { usePwaBottomRecovery } from "@/hooks/use-pwa-bottom-recovery";
import { cn } from "@/lib/utils";
import * as userActions from "@/store/modules/user/actions";
import { requestLectumAppRefreshAfterReturningToTop } from "@/utils/app-refresh";
import { buildAuthRouteWithRedirect } from "@/utils/auth-redirect";
import { COMMUNITY_CREATE_POST_HREF } from "@/utils/community";
import { markCommunityPublishTipSeen } from "@/utils/community-publish-tip";
import { recordAppNavigationPoint } from "@/utils/navigation-history";
import {
  needsSocialSharingRedirect,
  SOCIAL_SHARING_PROFILE_PATH,
} from "@/utils/profile-social-sharing";
import {
  getProfessionalRegistrationRequirementPath,
  PSYCHOLOGIST_ONBOARDING_PATHS,
} from "@/utils/psychologist-onboarding";

import {
  canStayDuringPaidOnboarding,
  DEFAULT_RESTRICTED_AREA_COPY,
  getMobileNavigationActiveHref,
  getNavigation,
  getNavigationContextPathname,
  isDesktopActivePath,
  isPathOrDescendant,
  isPrimaryDesktopNavigationPath,
  NEED_RESET_PATH,
  NOTIFICATIONS_HREF,
  NotificationUnreadIndicator,
  normalizePathname,
  PAID_ONBOARDING_MANAGEMENT_PATHS,
  type PrivateTemplateProps,
  RESTRICTED_AREA_COPY_BY_PATH,
  shouldShowMobileNavigationForPath,
} from "./navigation";

import {
  readDesktopSidebarPreference,
  subscribeDesktopSidebarPreference,
  writeDesktopSidebarPreference,
} from "./sidebar-preference";

const CreateCommunityPostLogic = dynamic(
  () =>
    import("@/app/app/community/[slug]/post/new/logic").then(
      (module) => module.CreateCommunityPostLogic,
    ),
  { ssr: false },
);

export const PrivateTemplate = (props: PrivateTemplateProps) => (
  <ContentVideoHost>
    <PrivateTemplateContent {...props} />
  </ContentVideoHost>
);

const PrivateTemplateContent = ({
  allowAnonymous = false,
  bottomNavigationCenterAction,
  children,
  contentClassName,
  desktopSidebarDefaultCollapsed,
  desktopNavigation = "sidebar",
  navigationDimmed = false,
  navigationHidden = false,
  navigationTheme = "default",
  restrictedAreaBackLink,
  showHeader = true,
  showMobileNavigation = true,
  showNavigation,
}: PrivateTemplateProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const storedUser = useAppSelector((state) => state.user);
  const { out } = useSignOut();
  const hasToken = useAuthTokenPresence();
  const conversion = useProgressiveConversion();
  const [createPostModalOpen, setCreatePostModalOpen] = useState(false);
  const bottomNavigationRef = useRef<HTMLElement | null>(null);

  const { hidrate } = useAuth({ enableHidrate: hasToken });
  const { hasUnread } = useUnreadNotificationStatus(hasToken);
  const { watched: verificationVideoWatched } = useVerificationVideo();
  const hasUnreadNotifications = (hasToken && hasUnread) || !verificationVideoWatched;

  useEffect(() => {
    if (hidrate.data?.id) {
      dispatch(userActions.create(hidrate.data));
    }
  }, [dispatch, hidrate.data]);

  const sessionUser = hasToken && !hidrate.isError ? (hidrate.data ?? storedUser) : null;
  const needsRegistrationCheck = Boolean(hasToken && sessionUser?.role === "psicologo");
  const addressCheck = useQuery({
    queryKey: keys.psychologistBilling.current(),
    queryFn: getPsychologistBillingCurrent,
    enabled: needsRegistrationCheck,
    staleTime: 60_000,
    refetchOnMount: true,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const navigation = useMemo(() => getNavigation(sessionUser?.role), [sessionUser?.role]);
  const shouldShowNavigation = showNavigation ?? showHeader;
  const normalizedPathname = normalizePathname(pathname);
  // Cached success remains usable while a stale query refreshes during navigation.
  const registrationCheckReady = addressCheck.isSuccess;
  const registrationRequirement = registrationCheckReady
    ? getProfessionalRegistrationRequirementPath(sessionUser, addressCheck.data)
    : null;
  const isRegistrationManagementPath =
    normalizedPathname === PSYCHOLOGIST_ONBOARDING_PATHS.completion ||
    PAID_ONBOARDING_MANAGEMENT_PATHS.has(normalizedPathname);
  const registrationBlocksPage =
    needsRegistrationCheck &&
    !isRegistrationManagementPath &&
    (!registrationCheckReady ||
      (registrationRequirement !== null &&
        !canStayDuringPaidOnboarding(normalizedPathname, registrationRequirement)));
  const showSharingReminder =
    hasToken &&
    !hidrate.isError &&
    needsSocialSharingRedirect(
      sessionUser,
      normalizedPathname,
      registrationCheckReady,
      registrationRequirement,
      isRegistrationManagementPath,
    );
  const navigationContextPathname = getNavigationContextPathname(normalizedPathname);
  const shouldRenderMobileNavigation =
    shouldShowNavigation &&
    showMobileNavigation &&
    shouldShowMobileNavigationForPath(navigationContextPathname);
  const shouldRenderDesktopSidebar = shouldShowNavigation && desktopNavigation === "sidebar";
  const isMainDesktopNavigationRoute = isPrimaryDesktopNavigationPath(navigationContextPathname);
  const desktopSidebarRouteDefaultCollapsed =
    desktopSidebarDefaultCollapsed ?? !isMainDesktopNavigationRoute;
  const storedDesktopSidebarPreference = useSyncExternalStore(
    subscribeDesktopSidebarPreference,
    () => readDesktopSidebarPreference(navigationContextPathname),
    () => null,
  );
  const isDesktopSidebarCollapsed =
    storedDesktopSidebarPreference ?? desktopSidebarRouteDefaultCollapsed;
  const isNavigationRenderedVisible = !navigationHidden;
  const isMobileNavigationRenderedVisible = !navigationHidden;
  usePwaBottomRecovery(
    bottomNavigationRef,
    shouldRenderMobileNavigation && isMobileNavigationRenderedVisible && !navigationDimmed,
  );
  const mobileNavigationActiveHref = getMobileNavigationActiveHref(navigationContextPathname);
  const centerAction = bottomNavigationCenterAction ?? {
    ariaLabel: "Criar publicação",
    href: COMMUNITY_CREATE_POST_HREF,
    scroll: false,
  };
  const navigationAwarePageShellClassName = cn(
    shouldRenderMobileNavigation
      ? "pb-[var(--lectum-mobile-bottom-nav-aware-padding)] sm:pb-[calc(var(--lectum-mobile-bottom-nav-height)_+_1.25rem)]"
      : undefined,
    shouldRenderDesktopSidebar
      ? cn(isDesktopSidebarCollapsed ? "lg:pl-[88px]" : "lg:pl-[240px]", "lg:pb-8")
      : undefined,
  );
  const pageShellClassName = cn(navigationAwarePageShellClassName, contentClassName);
  const mobileNavigationAwareFabBottom =
    shouldRenderMobileNavigation && isMobileNavigationRenderedVisible
      ? "calc(var(--lectum-mobile-bottom-nav-height) + 0.625rem)"
      : "var(--lectum-bottom-fixed-padding)";
  const mobileNavigationAwareFabBottomSm =
    shouldRenderMobileNavigation && isMobileNavigationRenderedVisible
      ? "calc(var(--lectum-mobile-bottom-nav-height) + 1.625rem)"
      : "var(--lectum-bottom-fixed-padding)";
  const pageShellStyle = {
    "--lectum-mobile-nav-aware-fab-bottom": mobileNavigationAwareFabBottom,
    "--lectum-mobile-nav-aware-fab-bottom-sm": mobileNavigationAwareFabBottomSm,
  } as CSSProperties;
  const isSessionLoading =
    hasToken && !sessionUser && (hidrate.isLoading || hidrate.isPending || hidrate.isFetching);
  const shouldShowSessionError = Boolean(hasToken && hidrate.isError);
  const restrictedAreaCopy =
    RESTRICTED_AREA_COPY_BY_PATH.get(normalizedPathname) ?? DEFAULT_RESTRICTED_AREA_COPY;
  const shouldRequirePasswordReset = Boolean(sessionUser?.need_reset);
  const isNeedResetPath = isPathOrDescendant(normalizedPathname, NEED_RESET_PATH);
  const shouldRedirectToNeedReset =
    hasToken &&
    !isSessionLoading &&
    !shouldShowSessionError &&
    shouldRequirePasswordReset &&
    !isNeedResetPath;

  const navigateToAuth = (href: string) => {
    const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const authHref = buildAuthRouteWithRedirect(href, returnTo);
    if (hasToken || shouldShowSessionError) {
      void out(authHref);
      return;
    }

    window.location.href = authHref;
  };

  useEffect(() => {
    recordAppNavigationPoint(pathname);
  }, [pathname]);

  useEffect(() => {
    if (!hasToken || isSessionLoading || shouldShowSessionError) return;
    if (sessionUser?.need_reset) return;

    if (
      !registrationRequirement ||
      canStayDuringPaidOnboarding(normalizedPathname, registrationRequirement)
    )
      return;
    router.replace(registrationRequirement);
  }, [
    hasToken,
    isSessionLoading,
    normalizedPathname,
    router,
    sessionUser,
    shouldShowSessionError,
    registrationRequirement,
  ]);

  useEffect(() => {
    if (!shouldRedirectToNeedReset) return;

    const redirectTo =
      normalizedPathname && normalizedPathname !== "/"
        ? `?redirectTo=${encodeURIComponent(normalizedPathname)}`
        : "";

    router.replace(`${NEED_RESET_PATH}${redirectTo}`);
  }, [normalizedPathname, router, shouldRedirectToNeedReset]);

  const toggleDesktopSidebar = () => {
    const nextValue = !isDesktopSidebarCollapsed;

    writeDesktopSidebarPreference(navigationContextPathname, nextValue);
  };

  const handleNavigationItemClick = (
    event: ReactMouseEvent<HTMLAnchorElement>,
    isActive: boolean,
  ) => {
    if (!isActive) return;

    event.preventDefault();
    void requestLectumAppRefreshAfterReturningToTop("navigation");
  };

  const handleCreatePostClick = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    markCommunityPublishTipSeen(sessionUser?.id);
    if (centerAction.onClick) {
      centerAction.onClick(event);
      return;
    }
    event.preventDefault();
    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_comentar", {
        intent: { returnTo: centerAction.href, type: "create_post" },
      });
      return;
    }
    setCreatePostModalOpen(true);
  };

  const bottomNavigationMarkup = shouldRenderMobileNavigation ? (
    <nav
      aria-label="Navegação principal"
      data-fixed-bottom-recovery
      ref={bottomNavigationRef}
      inert={!isMobileNavigationRenderedVisible}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 transition-[transform,opacity,filter] duration-200 ease-out sm:bottom-4 sm:left-1/2 sm:right-auto sm:w-[min(560px,calc(100vw-2rem))] sm:-translate-x-1/2 sm:rounded-[var(--lectum-card-radius)] lg:hidden",
        navigationDimmed ? "opacity-55 brightness-90 saturate-75" : "opacity-100",
        navigationTheme === "solidWhite"
          ? "border-t border-border bg-surface text-foreground shadow-lectum-soft dark:border-border dark:bg-surface dark:shadow-lectum-soft"
          : "border-t border-border bg-surface/95 text-foreground shadow-lectum-soft backdrop-blur supports-[backdrop-filter]:bg-surface/85 sm:border dark:shadow-lectum-soft",
      )}
      style={{
        minHeight: "var(--lectum-mobile-bottom-nav-height)",
        paddingBottom: "var(--lectum-bottom-nav-padding)",
        transform: isMobileNavigationRenderedVisible ? "translateY(0)" : "translateY(140%)",
        pointerEvents: isMobileNavigationRenderedVisible && !navigationDimmed ? "auto" : "none",
      }}
    >
      <ul className="mx-auto grid w-full max-w-[560px] grid-cols-5">
        {navigation.map((item, index) => {
          const Icon = item.mobileIcon ?? item.icon;
          const isActive = item.href === mobileNavigationActiveHref;
          const shouldShowUnreadIndicator =
            hasUnreadNotifications && item.href === NOTIFICATIONS_HREF;

          // Favorites remain in the profile area; mobile prioritizes publishing.
          if (index === 2) {
            return (
              <li className="relative flex min-h-16 items-center justify-center" key="create-post">
                <Link
                  aria-label={centerAction.ariaLabel}
                  className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  data-community-create-post="mobile-navigation"
                  href={centerAction.href}
                  onClick={handleCreatePostClick}
                  scroll={centerAction.scroll}
                  title={centerAction.title ?? centerAction.ariaLabel}
                >
                  <Plus className="h-7 w-7 stroke-[2.2]" aria-hidden="true" />
                  <span className="sr-only">{centerAction.ariaLabel}</span>
                </Link>
              </li>
            );
          }

          return (
            <li key={item.href}>
              <Link
                aria-label={
                  shouldShowUnreadIndicator ? `${item.label}, há notificações não lidas` : undefined
                }
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[0.68rem] font-semibold transition",
                  isActive ? "text-primary" : "text-muted hover:text-primary",
                )}
                href={item.href}
                onClick={(event) =>
                  handleNavigationItemClick(
                    event,
                    isActive && navigationContextPathname === item.href,
                  )
                }
              >
                <span className="relative inline-grid h-5 w-5 place-items-center">
                  <Icon className="h-5 w-5" aria-hidden={true} />
                  {shouldShowUnreadIndicator ? <NotificationUnreadIndicator /> : null}
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  ) : null;

  const desktopSidebarMarkup = shouldRenderDesktopSidebar ? (
    <aside
      aria-label="Navegação principal"
      className={cn(
        "fixed inset-y-0 left-0 z-50 hidden border-border border-r bg-surface py-6 text-foreground transition-[width,transform,opacity,filter,padding] duration-200 ease-out lg:flex lg:flex-col",
        isDesktopSidebarCollapsed ? "w-[88px] px-2" : "w-[240px] px-4",
        navigationDimmed ? "opacity-55 brightness-95 saturate-75" : "opacity-100",
        isNavigationRenderedVisible ? "translate-x-0" : "-translate-x-full opacity-0",
      )}
      style={{
        paddingTop: "max(24px, env(safe-area-inset-top))",
        pointerEvents: isNavigationRenderedVisible && !navigationDimmed ? "auto" : "none",
      }}
    >
      <button
        aria-label={isDesktopSidebarCollapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
        aria-pressed={!isDesktopSidebarCollapsed}
        className="absolute top-9 right-0 z-20 inline-grid h-6 w-6 translate-x-1/2 place-items-center rounded-full border border-border/70 bg-surface/95 text-muted opacity-75 shadow-lectum-soft transition-[background,color,opacity,transform,box-shadow] duration-200 ease-out hover:scale-[1.03] hover:bg-background hover:text-foreground hover:opacity-100 hover:shadow-lectum-soft focus-visible:bg-background focus-visible:text-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 active:scale-95"
        onClick={toggleDesktopSidebar}
        title={isDesktopSidebarCollapsed ? "Expandir menu" : "Recolher menu"}
        type="button"
      >
        <ChevronLeft
          className={cn(
            "h-3 w-3 transition-transform duration-200 ease-out",
            isDesktopSidebarCollapsed ? "rotate-180" : "rotate-0",
          )}
          aria-hidden="true"
          strokeWidth={2}
        />
      </button>

      <div
        className={cn(
          "relative mb-8 flex h-12 items-center",
          isDesktopSidebarCollapsed ? "justify-center" : "justify-start",
        )}
      >
        <Link
          aria-label="Ir para a página inicial da Lectum"
          className={cn(
            "group/brand relative flex min-w-0 items-center rounded-2xl transition-[opacity,transform,box-shadow] duration-200 ease-out hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
            isDesktopSidebarCollapsed
              ? "h-12 w-12 justify-center"
              : "h-12 flex-1 justify-start overflow-hidden",
          )}
          href="/psicologos"
          title={isDesktopSidebarCollapsed ? "Lectum" : undefined}
        >
          <span
            aria-hidden={isDesktopSidebarCollapsed}
            className={cn(
              "flex min-w-0 items-center transition-[opacity,transform,filter] duration-200 ease-out",
              isDesktopSidebarCollapsed
                ? "pointer-events-none -translate-x-1 opacity-0 blur-[1px]"
                : "translate-x-0 opacity-100 blur-0",
            )}
          >
            <Logo className="w-[132px] shrink-0" />
          </span>
          <span
            aria-hidden={!isDesktopSidebarCollapsed}
            className={cn(
              "absolute inset-0 inline-grid place-items-center transition-[opacity,transform,filter] duration-200 ease-out",
              isDesktopSidebarCollapsed
                ? "scale-100 opacity-100 blur-0"
                : "pointer-events-none scale-95 opacity-0 blur-[1px]",
            )}
          >
            <span className="inline-grid h-11 w-11 place-items-center rounded-2xl text-primary">
              <LogoIcon className="h-[34px] w-[34px] shrink-0" />
            </span>
          </span>
        </Link>
      </div>

      <nav className="flex flex-1 flex-col gap-1" aria-label="Menu lateral">
        {navigation.map((item, index) => {
          const Icon = item.icon;
          const isActive = isDesktopActivePath(navigationContextPathname, item);
          const shouldShowUnreadIndicator =
            hasUnreadNotifications && item.href === NOTIFICATIONS_HREF;

          if (index === 2) {
            return (
              <Link
                aria-label={centerAction.ariaLabel}
                className={cn(
                  "flex min-h-12 items-center rounded-2xl border border-primary/45 bg-surface text-[15px] font-bold text-primary transition hover:border-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                  isDesktopSidebarCollapsed ? "justify-center px-0" : "gap-3 px-3",
                )}
                data-community-create-post="desktop-sidebar"
                href={centerAction.href}
                key="desktop-create-post"
                onClick={handleCreatePostClick}
                scroll={centerAction.scroll}
                title={
                  isDesktopSidebarCollapsed
                    ? (centerAction.title ?? centerAction.ariaLabel)
                    : undefined
                }
              >
                <span className="relative inline-grid h-5 w-5 shrink-0 place-items-center">
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className={cn("truncate", isDesktopSidebarCollapsed ? "sr-only" : undefined)}>
                  Criar post
                </span>
              </Link>
            );
          }

          return (
            <Link
              aria-label={
                shouldShowUnreadIndicator ? `${item.label}, há notificações não lidas` : undefined
              }
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-12 items-center rounded-2xl text-[15px] font-bold transition",
                isDesktopSidebarCollapsed ? "justify-center px-0" : "gap-3 px-3",
                isActive
                  ? "bg-primary-soft text-primary"
                  : "text-muted hover:bg-primary-soft/60 hover:text-primary",
              )}
              href={item.href}
              key={item.href}
              onClick={(event) => handleNavigationItemClick(event, isActive)}
              title={
                isDesktopSidebarCollapsed
                  ? shouldShowUnreadIndicator
                    ? `${item.label} — há notificações não lidas`
                    : item.label
                  : undefined
              }
            >
              <span className="relative inline-grid h-5 w-5 shrink-0 place-items-center">
                <Icon className="h-5 w-5" aria-hidden={true} />
                {shouldShowUnreadIndicator ? <NotificationUnreadIndicator /> : null}
              </span>
              <span className={cn("truncate", isDesktopSidebarCollapsed ? "sr-only" : undefined)}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  ) : null;

  const navigationMarkup = shouldShowNavigation ? (
    <>
      {bottomNavigationMarkup}
      {desktopSidebarMarkup}
    </>
  ) : null;

  // Session and registration resolve in sequence on a cold start. Keep one shell
  // until both are ready, without mounting protected content before validation.
  const isRegistrationLoading =
    registrationBlocksPage &&
    !addressCheck.isError &&
    !shouldShowSessionError &&
    !shouldRedirectToNeedReset;

  if (isSessionLoading || isRegistrationLoading) {
    return (
      <>
        <NotificationManager />
        <PageShell
          contentClassName={cn(
            "grid min-h-[55vh] place-items-center",
            navigationAwarePageShellClassName,
          )}
          style={pageShellStyle}
        >
          <LoadingState label="Carregando sua sessão" />
        </PageShell>
        {navigationMarkup}
      </>
    );
  }

  if (!hasToken && allowAnonymous) {
    return (
      <>
        <NotificationManager />
        <PageShell contentClassName={pageShellClassName} style={pageShellStyle}>
          {children}
        </PageShell>
        {navigationMarkup}
      </>
    );
  }

  if (!hasToken || shouldShowSessionError) {
    const visibleCopy = shouldShowSessionError
      ? {
          description:
            "Não conseguimos confirmar sua sessão agora. Tente novamente sem perder seus dados ou entre de novo.",
          title: "Não foi possível validar sua sessão",
        }
      : restrictedAreaCopy;

    return (
      <>
        <NotificationManager />
        <PageShell
          contentClassName={cn(
            "grid min-h-[55vh] place-items-center",
            navigationAwarePageShellClassName,
          )}
          style={pageShellStyle}
        >
          <RestrictedAreaState
            backLink={restrictedAreaBackLink}
            copy={visibleCopy}
            onLogin={() => navigateToAuth("/auth/login")}
            onRetry={() => void hidrate.refetch()}
            onSignup={() => navigateToAuth("/auth/profile-selection")}
            sessionUnavailable={shouldShowSessionError}
          />
        </PageShell>
        {navigationMarkup}
      </>
    );
  }

  if (shouldRedirectToNeedReset) {
    return (
      <>
        <NotificationManager />
        <PageShell
          contentClassName={cn(
            "grid min-h-[55vh] place-items-center",
            navigationAwarePageShellClassName,
          )}
          style={pageShellStyle}
        >
          <LoadingState label="Preparando troca de senha obrigatória" />
        </PageShell>
        {navigationMarkup}
      </>
    );
  }

  if (registrationBlocksPage) {
    return (
      <>
        <NotificationManager />
        <PageShell
          contentClassName={cn(
            "grid min-h-[55vh] place-items-center",
            navigationAwarePageShellClassName,
          )}
          style={pageShellStyle}
        >
          <InlineAlert title="Não foi possível conferir seu cadastro" variant="error">
            <button
              className="mt-3 text-primary underline"
              type="button"
              onClick={() => void addressCheck.refetch()}
            >
              Tentar novamente
            </button>
            <Link className="ml-4 text-primary underline" href="/app/profissional/assinatura">
              Minha assinatura
            </Link>
          </InlineAlert>
        </PageShell>
        {navigationMarkup}
      </>
    );
  }

  return (
    <>
      <NotificationManager />
      <PageShell contentClassName={pageShellClassName} style={pageShellStyle}>
        <CourtesyExpiryBanner enabled={Boolean(hasToken && sessionUser?.role === "psicologo")} />
        {showSharingReminder ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--lectum-card-radius)] border border-border bg-surface px-4 py-3 text-sm">
            <span>Seu perfil tem informações pendentes.</span>
            <Link
              className="inline-flex min-h-11 items-center font-semibold text-primary"
              href={SOCIAL_SHARING_PROFILE_PATH}
            >
              Completar perfil
            </Link>
          </div>
        ) : null}
        {children}
      </PageShell>
      {navigationMarkup}
      {createPostModalOpen ? (
        <CreateCommunityPostLogic
          asModalSlot
          onCloseComplete={() => setCreatePostModalOpen(false)}
        />
      ) : null}
      <FollowBeforePublishDialog />
      {sessionUser?.id && !sessionUser.need_reset && canPromptLegalOnPath(normalizedPathname) ? (
        <LegalAcceptanceRequest key={sessionUser.id} userId={sessionUser.id} />
      ) : null}
      {sessionUser?.role === "psicologo" && sessionUser.id && !sessionUser.need_reset ? (
        <Suspense fallback={null}>
          <WhatsappWeekPrompt
            key={sessionUser.id}
            userId={sessionUser.id}
            paused={createPostModalOpen || navigationHidden}
          />
        </Suspense>
      ) : null}
    </>
  );
};
