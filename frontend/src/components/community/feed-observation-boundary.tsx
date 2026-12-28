"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { markDistributionObservationFinished } from "@/components/analytics/distribution-observation-events";

export function FeedObservationBoundary({
  exposureId,
  children,
}: {
  exposureId?: string;
  children: ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!exposureId || !element.current) return;
    const card = element.current;
    let entered = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      if (entry.isIntersecting) entered = true;
      // Scroll restoration can also place an earlier card above the viewport.
      if (!entry.isIntersecting && entry.boundingClientRect.bottom <= 0)
        markDistributionObservationFinished(exposureId);
    });
    observer.observe(card);
    // The last card cannot leave the viewport until another batch is appended.
    // An explicit attempt to scroll beyond the end closes it neutrally as well.
    const advanceAtEnd = () => {
      const page = document.scrollingElement;
      if (
        !entered ||
        !page ||
        document.visibilityState !== "visible" ||
        document.querySelector('[aria-modal="true"]')
      )
        return;
      if (page.scrollHeight - page.scrollTop - page.clientHeight > 2) return;
      if (card.getBoundingClientRect().top < window.innerHeight)
        markDistributionObservationFinished(exposureId);
    };
    const wheel = (event: WheelEvent) => {
      if (event.deltaY > 0) advanceAtEnd();
    };
    const keyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        (target instanceof Element &&
          target.closest("input, textarea, select, button, a, [contenteditable]"))
      )
        return;
      if (["ArrowDown", "PageDown", "End", " "].includes(event.key)) advanceAtEnd();
    };
    let touchY: number | null = null;
    const touchStart = (event: TouchEvent) => {
      touchY = event.touches[0]?.clientY ?? null;
    };
    const touchMove = (event: TouchEvent) => {
      const next = event.touches[0]?.clientY;
      if (touchY !== null && next !== undefined && touchY - next > 8) advanceAtEnd();
      touchY = next ?? null;
    };
    window.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("keydown", keyDown);
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
    };
  }, [exposureId]);
  return (
    <div ref={element} className="min-w-0">
      {children}
    </div>
  );
}
