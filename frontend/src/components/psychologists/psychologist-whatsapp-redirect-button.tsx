"use client";

import { ExternalLink, ShieldCheck } from "lucide-react";
import Image from "next/image";
import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { useImportantActionTracking } from "@/api/callers/analytics";
import { useDirectoryPsychologistContactClick } from "@/api/callers/directory";
import { getApiErrorStatus } from "@/api/errors";
import type { DisplayMode, ImportantActionTrackingRequest } from "@/api/req/analytics";
import { getOrCreateAnalyticsIdentity } from "@/components/analytics/storage";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";
import { guestMeasurementToken } from "@/components/privacy/attribution-client";
import { hasInternalMeasurementConsent } from "@/components/privacy/internal-measurement";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useModalPortalHost } from "@/hooks/use-modal-portal-host";
import { useModalScrollLock } from "@/hooks/use-modal-scroll-lock";
import { cn } from "@/lib/utils";
import { Button } from "@/registry/new-york-v4/ui/button";
import { getCurrentInteractionPath, interactionAnalyticsPath } from "@/utils/analytics-path";
import { formatCrpLabel } from "@/utils/crp";
import { normalizeTrustedWhatsAppUrl } from "@/utils/external-url";
import { isPublicMediaUrl, resolvePublicMediaUrl } from "@/utils/media";
import {
  getProfessionalShortDisplayName,
  normalizeProfessionalDisplayName,
  normalizeProfessionalNamePart,
} from "@/utils/professional-name";
import { useWhatsAppPricingNotice } from "./whatsapp-pricing-provider";

export const WHATSAPP_REDIRECT_MIN_DELAY_MS = 900;
export const WHATSAPP_REDIRECT_FALLBACK_VISIBLE_DELAY_MS = 2300;

export type PsychologistWhatsAppIdentity = {
  id: string;
  name: string;
  avatar?: string | null;
  crp?: string | null;
  typeLabel?: string | null;
  whatsappName?: string | null;
  whatsappUrl?: string | null;
};

export type PsychologistWhatsAppTrackingContext = {
  distributionExposureId?: string;
  pageKind?: string;
  path?: string;
  targetId?: string | null;
  targetType?: string | null;
};

type PsychologistWhatsAppRedirectButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "type"
> & {
  children: ReactNode;
  importantActionType?: ImportantActionTrackingRequest["action_type"];
  psychologist: PsychologistWhatsAppIdentity;
  stopPropagation?: boolean;
  trackingContext?: PsychologistWhatsAppTrackingContext;
};

type PsychologistWhatsAppButtonContentProps = {
  iconClassName?: string;
  label?: string;
  labelClassName?: string;
};

type PsychologistWhatsAppRedirectModalProps = {
  isOpen: boolean;
  manualFallbackVisible: boolean;
  onClose: () => void;
  onManualOpen: () => void;
  psychologist: PsychologistWhatsAppIdentity;
  redirectUrl?: string | null;
};

type NavigatorWithStandalone = Navigator & { standalone?: boolean };

const getDisplayMode = (): DisplayMode => {
  if (typeof window === "undefined") return "unknown";

  const navigatorWithStandalone = window.navigator as NavigatorWithStandalone;
  if (window.matchMedia("(display-mode: fullscreen)").matches) return "fullscreen";
  if (window.matchMedia("(display-mode: minimal-ui)").matches) return "minimal-ui";

  if (
    window.matchMedia("(display-mode: standalone)").matches ||
    navigatorWithStandalone.standalone === true
  ) {
    return "standalone";
  }

  if (window.matchMedia("(display-mode: browser)").matches) return "browser";

  return "unknown";
};

const normalizeLectumWhatsAppTextGreeting = (
  text: string,
  psychologist: PsychologistWhatsAppIdentity,
) => {
  if (!text.includes("Lectum")) return text;

  const suffix = text.replace(/^Olá(?:\s+[^,]*)?,\s*/iu, "");
  if (suffix === text) return text;

  const whatsappName = getPsychologistWhatsappDisplayName(psychologist);
  const greeting = whatsappName ? `Olá ${whatsappName},` : "Olá,";

  return `${greeting} ${suffix}`;
};

const normalizeFallbackWhatsAppUrlText = (
  fallbackUrl?: string | null,
  psychologist?: PsychologistWhatsAppIdentity,
) => {
  const safeFallbackUrl = normalizeTrustedWhatsAppUrl(fallbackUrl);
  if (!safeFallbackUrl) return "";
  if (!psychologist) return safeFallbackUrl;

  try {
    const fallback = new URL(safeFallbackUrl);
    const fallbackText = fallback.searchParams.get("text");

    if (!fallbackText) return safeFallbackUrl;

    fallback.searchParams.set(
      "text",
      normalizeLectumWhatsAppTextGreeting(fallbackText, psychologist),
    );

    return fallback.toString();
  } catch {
    return safeFallbackUrl;
  }
};

const preserveFallbackWhatsAppText = (
  fallbackUrl: string,
  trackedUrl: string | null | undefined,
  psychologist: PsychologistWhatsAppIdentity,
) => {
  const safeFallbackUrl = normalizeFallbackWhatsAppUrlText(fallbackUrl, psychologist);
  const safeTrackedUrl = normalizeTrustedWhatsAppUrl(trackedUrl);
  if (!safeFallbackUrl) return "";
  if (!safeTrackedUrl) return safeFallbackUrl;

  try {
    const fallback = new URL(safeFallbackUrl);
    const fallbackText = fallback.searchParams.get("text");

    if (!fallbackText) return safeTrackedUrl;

    const tracked = new URL(safeTrackedUrl);
    tracked.searchParams.set("text", fallbackText);

    return tracked.toString();
  } catch {
    return safeFallbackUrl;
  }
};

const getInitials = (name: string) => {
  const parts = name.split(/\s+/).filter(Boolean);

  if (parts.length === 0) return "L";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const professionalLabel = (psychologist: PsychologistWhatsAppIdentity) => {
  const typeLabel = psychologist.typeLabel?.trim() || "Psicólogo(a)";

  return `${typeLabel} • ${formatCrpLabel(psychologist.crp)}`;
};

export const getPsychologistWhatsappDisplayName = (psychologist: PsychologistWhatsAppIdentity) =>
  normalizeProfessionalNamePart(psychologist.whatsappName) ||
  getProfessionalShortDisplayName(psychologist.name);

export const openPsychologistWhatsApp = (url: string) => {
  const trustedUrl = normalizeTrustedWhatsAppUrl(url);
  if (trustedUrl) window.location.assign(trustedUrl);
};

export const PsychologistWhatsAppButtonContent = ({
  iconClassName,
  label = "Chamar no WhatsApp",
  labelClassName,
}: PsychologistWhatsAppButtonContentProps) => (
  <>
    <WhatsAppIcon className={cn("h-5 w-5 shrink-0", iconClassName)} aria-hidden="true" />
    <span
      className={cn("min-w-0 truncate whitespace-nowrap text-center leading-none", labelClassName)}
    >
      {label}
    </span>
  </>
);

export const PsychologistWhatsAppRedirectModal = ({
  isOpen,
  manualFallbackVisible,
  onClose,
  onManualOpen,
  psychologist,
  redirectUrl,
}: PsychologistWhatsAppRedirectModalProps) => {
  const displayName = normalizeProfessionalDisplayName(psychologist.name) || psychologist.name;
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const portalHost = useModalPortalHost(isOpen, dialogRef);
  useModalScrollLock(isOpen);
  const departed = useRef(false);
  const avatarSrc = useMemo(
    () => resolvePublicMediaUrl(psychologist.avatar ?? null),
    [psychologist.avatar],
  );

  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;
    if (portalHost && !portalHost.contains(dialogRef.current)) return;

    dialogRef.current?.focus({ preventScroll: true });
  }, [isOpen, portalHost]);

  useEffect(() => {
    if (!isOpen) {
      departed.current = false;
      return;
    }
    const leave = () => {
      departed.current = true;
    };
    const resume = () => {
      if (!departed.current) return;
      departed.current = false;
      onClose();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") leave();
      else resume();
    };
    const pageshow = (event: PageTransitionEvent) => {
      if (event.persisted) leave();
      resume();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", pageshow);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", pageshow);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      aria-modal="true"
      className="fixed inset-0 z-[9999] flex min-h-dvh items-center justify-center bg-foreground/45 px-4 py-6 text-foreground backdrop-blur-md dark:bg-background/75 sm:px-6"
      data-psychologists-scroll-lock="true"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          if (manualFallbackVisible) onClose();
        }
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onTouchMove={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
      ref={dialogRef}
      role="dialog"
      tabIndex={-1}
    >
      <div className="w-full max-w-[420px] rounded-[30px] border border-border/90 bg-surface p-5 text-center shadow-[var(--lectum-shadow-soft)] sm:p-6">
        <div className="mx-auto grid h-28 w-28 place-items-center">
          <div className="relative grid h-24 w-24 place-items-center">
            <span className="absolute inset-0 rounded-full border border-success/20" />
            <span className="absolute -inset-1 animate-[spin_1.6s_linear_infinite] rounded-full border-2 border-transparent border-r-primary/70 border-t-success" />
            <span className="absolute -inset-3 animate-pulse rounded-full border border-success/15" />
            <span className="relative grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-primary-soft text-xl font-black text-primary ring-4 ring-surface">
              {avatarSrc ? (
                <Image
                  alt={displayName}
                  className="object-cover"
                  fill
                  sizes="80px"
                  src={avatarSrc}
                  unoptimized={isPublicMediaUrl(psychologist.avatar ?? null)}
                />
              ) : (
                getInitials(displayName)
              )}
            </span>
          </div>
        </div>

        <h2 className="mt-3 text-xl font-black tracking-[-0.03em] text-foreground" id={titleId}>
          {displayName}
        </h2>
        <p className="mt-1 text-sm font-semibold text-muted">{professionalLabel(psychologist)}</p>

        <div
          className="mt-5 rounded-2xl border border-whatsapp-contact/20 bg-whatsapp-contact/5 px-4 py-3"
          id={descriptionId}
        >
          <p className="inline-flex items-center justify-center gap-2 text-sm font-bold text-foreground">
            <WhatsAppIcon className="h-4 w-4 text-whatsapp-contact" aria-hidden="true" />
            Abrindo conversa no WhatsApp
          </p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Preparando a abertura do WhatsApp para você continuar o contato.
          </p>
        </div>

        {manualFallbackVisible ? (
          <div className="mt-5 grid gap-3">
            <Button
              className="h-11 rounded-2xl bg-whatsapp-contact text-primary-foreground hover:bg-whatsapp-contact/90"
              disabled={!redirectUrl}
              onClick={onManualOpen}
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Abrir WhatsApp
            </Button>
            <button
              className="text-xs font-semibold text-muted transition hover:text-foreground"
              onClick={onClose}
              type="button"
            >
              Voltar à Lectum
            </button>
            <p className="inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-subtle">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Se nada abrir, use o botão acima.
            </p>
          </div>
        ) : null}
      </div>
    </div>,
    portalHost ?? document.body,
  );
};

export const PsychologistWhatsAppRedirectButton = ({
  children,
  className,
  disabled,
  importantActionType = "whatsapp_click",
  onClick,
  psychologist,
  stopPropagation = false,
  trackingContext,
  ...props
}: PsychologistWhatsAppRedirectButtonProps) => {
  const [isTransitionOpen, setIsTransitionOpen] = useState(false);
  const [transitionKey, setTransitionKey] = useState<string | null>(null);
  const targetKey = JSON.stringify([psychologist.id, psychologist.whatsappUrl]);
  const [manualFallbackVisible, setManualFallbackVisible] = useState(false);
  const [redirectUrl, setRedirectUrl] = useState(psychologist.whatsappUrl ?? "");
  const timersRef = useRef<number[]>([]);
  const tracking = useDirectoryPsychologistContactClick(psychologist.id, undefined, {
    exposureId: trackingContext?.distributionExposureId,
    fromProfile:
      !trackingContext?.distributionExposureId &&
      trackingContext?.pageKind === "psychologist_profile",
  });
  const importantActionTracking = useImportantActionTracking();
  const conversion = useProgressiveConversion();
  const requestPricingNotice = useWhatsAppPricingNotice();
  const contactSession = useRef<object | null>(null);
  const pendingContact = useRef<object | null>(null);

  useEffect(() => {
    contactSession.current = { id: psychologist.id, url: psychologist.whatsappUrl };
    return () => {
      contactSession.current = null;
      pendingContact.current = null;
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
    };
  }, [psychologist.id, psychologist.whatsappUrl]);

  useEffect(() => {
    const timers = timersRef.current;

    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const setTimer = (callback: () => void, ms: number) => {
    const timer = window.setTimeout(callback, ms);
    timersRef.current.push(timer);
  };

  const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);

    if (event.defaultPrevented) return;

    event.preventDefault();

    if (stopPropagation) {
      event.stopPropagation();
    }

    if (disabled || !psychologist.whatsappUrl) return;

    const fallbackUrl = normalizeFallbackWhatsAppUrlText(psychologist.whatsappUrl, psychologist);

    if (!fallbackUrl) return;

    const session = contactSession.current;
    if (!session || pendingContact.current) return;
    const attempt = {};
    pendingContact.current = attempt;
    const isCurrent = () =>
      pendingContact.current === attempt && contactSession.current === session;
    if (!(await requestPricingNotice()) || !isCurrent()) {
      if (pendingContact.current === attempt) pendingContact.current = null;
      return;
    }

    if (!conversion.requestWhatsAppAccess(fallbackUrl)) {
      pendingContact.current = null;
      return;
    }

    setRedirectUrl(fallbackUrl);
    setTransitionKey(targetKey);
    setManualFallbackVisible(false);
    setIsTransitionOpen(true);

    const startedAt = performance.now();
    const allowedAtStart = hasInternalMeasurementConsent();
    const guestTokenAtStart = allowedAtStart ? guestMeasurementToken() : null;
    let nextUrl: string;
    let museSmoke = false;
    try {
      const data = await tracking.mutateAsync(true);
      if (!isCurrent()) return;
      museSmoke = data.muse_smoke === true;
      nextUrl = preserveFallbackWhatsAppText(fallbackUrl, data.whatsapp_url, psychologist);
    } catch (error) {
      if (!isCurrent()) return;
      pendingContact.current = null;
      setIsTransitionOpen(false);
      const status = getApiErrorStatus(error);
      toast.error(
        status === 403 || status === 404
          ? "Este profissional não está disponível para contato no momento."
          : "Não foi possível verificar a disponibilidade. Tente novamente.",
      );
      return;
    }
    const measurementAllowed = allowedAtStart && hasInternalMeasurementConsent();
    const analyticsIdentity = measurementAllowed ? getOrCreateAnalyticsIdentity() : null;
    if (analyticsIdentity && !museSmoke) {
      void importantActionTracking
        .mutateAsync({
          event_id: crypto.randomUUID(),
          measurement_allowed: measurementAllowed,
          ...(guestTokenAtStart && guestTokenAtStart === guestMeasurementToken()
            ? { guest_token: guestTokenAtStart }
            : {}),
          action_type: importantActionType,
          display_mode: getDisplayMode(),
          occurred_at: new Date().toISOString(),
          page_kind: trackingContext?.pageKind,
          path: interactionAnalyticsPath(
            getCurrentInteractionPath() ?? trackingContext?.path ?? "/",
          ),
          session_id: analyticsIdentity.sessionId,
          target_id: trackingContext?.targetId ?? undefined,
          target_type: trackingContext?.targetType ?? undefined,
          visitor_id: analyticsIdentity.visitorId,
        })
        .catch(() => {
          // Analytics must never block the WhatsApp redirect.
        });
    }

    setTimer(() => setManualFallbackVisible(true), WHATSAPP_REDIRECT_FALLBACK_VISIBLE_DELAY_MS);

    setRedirectUrl(nextUrl);

    const elapsed = performance.now() - startedAt;
    const remainingDelay = Math.max(0, WHATSAPP_REDIRECT_MIN_DELAY_MS - elapsed);

    setTimer(() => {
      if (isCurrent()) openPsychologistWhatsApp(nextUrl);
    }, remainingDelay);
  };

  const handleManualOpen = () => {
    const trustedUrl = normalizeTrustedWhatsAppUrl(redirectUrl);
    if (!trustedUrl) return;

    window.open(trustedUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <>
      <button
        className={cn(
          "inline-flex min-w-0 max-w-full items-center justify-center gap-2 whitespace-nowrap",
          className,
        )}
        disabled={disabled || !normalizeTrustedWhatsAppUrl(psychologist.whatsappUrl)}
        onClick={handleClick}
        type="button"
        {...props}
      >
        {children}
      </button>

      <PsychologistWhatsAppRedirectModal
        isOpen={isTransitionOpen && transitionKey === targetKey}
        manualFallbackVisible={manualFallbackVisible}
        onClose={() => {
          pendingContact.current = null;
          for (const timer of timersRef.current) window.clearTimeout(timer);
          timersRef.current = [];
          setIsTransitionOpen(false);
        }}
        onManualOpen={handleManualOpen}
        psychologist={psychologist}
        redirectUrl={redirectUrl}
      />
    </>
  );
};
