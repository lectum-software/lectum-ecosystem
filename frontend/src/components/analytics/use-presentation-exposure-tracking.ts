"use client";

import { useCallback, useEffect, useRef } from "react";
import { useMeasurementScope } from "@/components/privacy/measurement-boundary";
import { bindDistributionExposure } from "./distribution-exposure-binding";

// Presentations have no post/reply target in the legacy analytics contract.
export function usePresentationExposureTracking(exposureId?: string | null) {
  const consentScope = useMeasurementScope();
  const element = useRef<HTMLVideoElement | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const currentBinding = useRef<() => void>(() => {});
  const bind = useCallback(() => {
    cleanup.current?.();
    cleanup.current = element.current
      ? bindDistributionExposure(element.current, exposureId ?? null, consentScope)
      : null;
  }, [exposureId, consentScope]);

  useEffect(() => {
    currentBinding.current = bind;
    bind();
    return () => {
      cleanup.current?.();
      cleanup.current = null;
    };
  }, [bind]);

  return useCallback((video: HTMLVideoElement | null) => {
    if (element.current === video) return;
    element.current = video;
    currentBinding.current();
  }, []);
}
