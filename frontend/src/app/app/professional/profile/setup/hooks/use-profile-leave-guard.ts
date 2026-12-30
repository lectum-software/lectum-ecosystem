"use client";
import { useEffect, useRef, useState } from "react";

type NavigationAttempt = Event & {
  navigationType: string;
  destination: { url: string; key: string };
  canIntercept: boolean;
};
type BrowserNavigation = EventTarget & { traverseTo: (key: string) => unknown };

export function useProfileLeaveGuard(dirty: boolean, busy: boolean) {
  const [pending, setPending] = useState<null | (() => void)>(null);
  const bypass = useRef(false);
  useEffect(() => {
    if (!dirty && !busy) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (bypass.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const click = (event: MouseEvent) => {
      if (
        bypass.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor =
        event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (!["http:", "https:"].includes(url.protocol)) return;
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search &&
        url.origin === window.location.origin
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setPending(() => () => window.location.assign(url.href));
    };
    const navigation = (window as Window & { navigation?: BrowserNavigation }).navigation;
    const navigate = (event: Event) => {
      const attempt = event as NavigationAttempt;
      if (
        bypass.current ||
        attempt.navigationType !== "traverse" ||
        !attempt.cancelable ||
        !attempt.canIntercept
      )
        return;
      attempt.preventDefault();
      setPending(() => () => navigation?.traverseTo(attempt.destination.key));
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    navigation?.addEventListener("navigate", navigate);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
      navigation?.removeEventListener("navigate", navigate);
    };
  }, [dirty, busy]);
  return {
    open: Boolean(pending),
    cancel: () => setPending(null),
    leave: () => {
      if (busy) return;
      bypass.current = true;
      pending?.();
      setPending(null);
    },
  };
}
