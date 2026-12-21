"use client";

import { useEffect, useRef, useState } from "react";
import { hasVisibleModalLayer } from "@/components/onboarding/modal-layer";
import { Button } from "@/registry/new-york-v4/ui/button";

export function ContextualThemeQuestion({
  communityName,
  canShow,
  claim,
  onAccept,
  isCurrent,
}: {
  communityName: string;
  canShow: () => boolean;
  claim: () => boolean;
  onAccept: () => Promise<unknown>;
  isCurrent: () => boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const alive = useRef(false);
  const busy = useRef(false);
  const [visible, setVisible] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "accepted" | "later" | "error">("idle");
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    const element = ref.current;
    if (!element || visible || typeof IntersectionObserver === "undefined") return;
    let intersecting = false;
    const reveal = () => {
      if (!intersecting || document.visibilityState !== "visible" || hasVisibleModalLayer()) return;
      const rect = element.getBoundingClientRect();
      const height = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(0, rect.top));
      const width = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(0, rect.left));
      if (rect.width <= 0 || rect.height <= 0 || height * width < (rect.width * rect.height) / 2)
        return;
      if (isCurrent() && canShow() && claim()) setVisible(true);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        intersecting = entry.isIntersecting && entry.intersectionRatio >= 0.5;
        reveal();
      },
      { threshold: [0, 0.5] },
    );
    observer.observe(element);
    const changes = new MutationObserver(reveal);
    changes.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open", "aria-modal", "data-state"],
    });
    document.addEventListener("visibilitychange", reveal);
    return () => {
      observer.disconnect();
      changes.disconnect();
      document.removeEventListener("visibilitychange", reveal);
    };
  }, [visible, canShow, claim, isCurrent]);

  const accept = async () => {
    if (busy.current || !isCurrent()) return;
    busy.current = true;
    setState("saving");
    try {
      await onAccept();
      if (alive.current && isCurrent()) setState("accepted");
    } catch {
      if (alive.current && isCurrent()) setState("error");
    } finally {
      busy.current = false;
    }
  };
  return (
    <section
      ref={ref}
      aria-hidden={!visible}
      data-contextual-theme-question={visible ? "visible" : "pending"}
      style={{ opacity: visible ? 1 : 0 }}
      className="rounded-[var(--lectum-card-radius)] border border-border bg-surface p-5 shadow-[var(--lectum-shadow-soft)]"
    >
      <div style={{ visibility: visible ? "visible" : "hidden" }}>
        <h2 className="mb-4 break-words text-base font-bold leading-6">
          Quer ver mais conteúdos sobre {communityName}?
        </h2>
        {state === "accepted" || state === "later" ? (
          <p role="status" className="text-sm leading-6 text-muted-foreground">
            {state === "accepted"
              ? `Você verá mais conteúdos sobre ${communityName}.`
              : "Tudo bem. Continue explorando."}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              <Button
                className="h-auto min-h-12 min-w-[115px] flex-1 whitespace-normal px-3 py-3 text-sm"
                disabled={!visible || state === "saving"}
                onClick={() => void accept()}
              >
                {state === "saving" ? "Salvando..." : "Tenho interesse"}
              </Button>
              <Button
                className="h-auto min-h-12 min-w-[115px] flex-1 whitespace-normal px-3 py-3 text-sm"
                variant="outline"
                disabled={!visible || state === "saving"}
                onClick={() => {
                  if (isCurrent()) setState("later");
                }}
              >
                Agora não
              </Button>
            </div>
            {state === "error" ? (
              <p role="alert" className="mt-3 text-sm text-destructive">
                Não foi possível salvar sua escolha. Tente novamente.
              </p>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
