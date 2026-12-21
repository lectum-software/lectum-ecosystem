"use client";

import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useLearningGeneration } from "@/components/content-preferences/use-learning-generation";
import { useAppSelector } from "@/hooks/redux";
import { prepareReelsSoundOnOpen } from "@/lib/video-sound-preference";
import {
  ContentVideoLaunchContext,
  ContentVideoOpenContext,
  type ContentVideoRequest,
  type ContentVideoSource,
  ContentVideoScope as SourceProvider,
  useContentVideoSource,
} from "./content-video-context";
import {
  clearContentVideoHistory,
  readContentVideoHistory,
  saveContentVideoHistory,
} from "./content-video-history";
import {
  contentVideoHref,
  readContentVideoLink,
  withoutContentVideoLink,
} from "./content-video-link";

const ContentVideoViewer = dynamic(
  () => import("./content-video-viewer").then((module) => module.ContentVideoViewer),
  { ssr: false },
);

export const ContentVideoHost = ({
  children,
  directLink = false,
}: {
  children: ReactNode;
  directLink?: boolean;
}) => {
  const [request, setRequest] = useState<ContentVideoRequest | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const scope = useContentVideoSource()?.mode ?? "root";
  const userId = useAppSelector((state) => state.user?.id) ?? "guest";
  const generation = useLearningGeneration();
  const previousGeneration = useRef(generation);
  useEffect(() => {
    const previous = previousGeneration.current;
    previousGeneration.current = generation;
    if (previous === "loading" || generation === "loading" || previous === generation) return;
    if (JSON.parse(previous)[1] === JSON.parse(generation)[1]) return;
    clearContentVideoHistory();
    window.history.replaceState(
      window.history.state,
      "",
      withoutContentVideoLink(window.location.href),
    );
    setRequest(null);
  }, [generation]);
  useEffect(() => {
    void pathname;
    const restore = (preserveOpen = false) => {
      const initial = readContentVideoLink(window.location.href);
      const owner = window.history.state?.lectumReelScope ?? "root";
      setRequest((current) =>
        preserveOpen && current
          ? current
          : initial
            ? directLink || owner === scope
              ? { initial }
              : null
            : readContentVideoHistory(scope, userId),
      );
    };
    const restoreHistory = () => restore();
    const restoreVisiblePage = () => restore(true);
    restore();
    window.addEventListener("popstate", restoreHistory);
    window.addEventListener("pageshow", restoreVisiblePage);
    return () => {
      window.removeEventListener("popstate", restoreHistory);
      window.removeEventListener("pageshow", restoreVisiblePage);
    };
  }, [pathname, scope, userId, directLink]);
  return (
    <ContentVideoLaunchContext.Provider
      value={(next) => {
        prepareReelsSoundOnOpen();
        clearContentVideoHistory();
        window.history.pushState(
          { ...window.history.state, lectumReelScope: scope },
          "",
          window.location.href,
        );
        setRequest(next);
      }}
    >
      <ContentVideoOpenContext.Provider value={request !== null}>
        {children}
        {request ? (
          <ContentVideoViewer
            key={JSON.stringify(request.initial)}
            {...request}
            onActiveVideo={(entry) => {
              window.history.replaceState(
                { ...window.history.state, lectumReelScope: scope },
                "",
                contentVideoHref(window.location.href, entry),
              );
            }}
            onClose={() => {
              clearContentVideoHistory();
              const state = { ...window.history.state };
              delete state.lectumReelScope;
              const watchPage = document.querySelector<HTMLElement>("[data-public-reel-page]");
              const postHref = watchPage?.dataset.postHref;
              if (postHref?.startsWith("/comunidades/")) {
                // A direct Reel exits to its post, not to a second video presentation.
                window.history.replaceState(state, "", window.location.href);
                router.replace(postHref);
                setRequest(null);
                return;
              }
              window.history.replaceState(state, "", withoutContentVideoLink(window.location.href));
              setRequest(null);
            }}
            onNavigate={(next) => {
              const state = { ...window.history.state };
              delete state.lectumReelScope;
              window.history.replaceState(state, "", withoutContentVideoLink(window.location.href));
              saveContentVideoHistory(next, scope, userId);
              setRequest(null);
            }}
          />
        ) : null}
      </ContentVideoOpenContext.Provider>
    </ContentVideoLaunchContext.Provider>
  );
};

export const ContentVideoScope = ({
  children,
  ...source
}: ContentVideoSource & { children: ReactNode }) => (
  <SourceProvider {...source}>
    <ContentVideoHost>{children}</ContentVideoHost>
  </SourceProvider>
);
