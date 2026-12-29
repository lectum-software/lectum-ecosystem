"use client";
import { ExternalLink, Share2 } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";
import { instagramProfileUrl, SOCIAL_SHARING_ANCHOR } from "@/utils/profile-social-sharing";
import type { FreeProfileForm } from "../use-form";
import { SectionCard } from "./profile-setup-shell";

export function SocialSharingFields({
  form,
  renderField,
}: {
  form: UseFormReturn<FreeProfileForm>;
  renderField: (name: "instagram_username", props: { required: boolean }) => ReactNode;
}) {
  useEffect(() => {
    if (window.location.hash !== `#${SOCIAL_SHARING_ANCHOR}`) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(SOCIAL_SHARING_ANCHOR)?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const authorized = useWatch({ control: form.control, name: "social_sharing_authorized" });
  const collaboration = useWatch({ control: form.control, name: "instagram_collaboration" });
  const username = useWatch({ control: form.control, name: "instagram_username" });
  const href = instagramProfileUrl(username ?? "");
  return (
    <div id={SOCIAL_SHARING_ANCHOR} className="scroll-mt-24">
      <SectionCard icon={Share2} title="Compartilhamento nas redes sociais">
        <div className="grid gap-4">
          <label className="flex items-start gap-3 text-sm leading-6">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-primary"
              {...form.register("social_sharing_authorized")}
            />
            <span>Autorizo a Lectum a compartilhar meu conteúdo nas redes sociais.</span>
          </label>
          {authorized ? (
            <>
              <label className="flex items-start gap-3 text-sm leading-6">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-primary"
                  {...form.register("instagram_collaboration")}
                />
                <span>
                  Quero receber um convite de colaboração para cada conteúdo meu que a Lectum
                  publicar no Instagram.
                </span>
              </label>
              {collaboration ? (
                <div>
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      {renderField("instagram_username", { required: true })}
                    </div>
                    <a
                      aria-label="Conferir perfil no Instagram"
                      aria-disabled={!href}
                      tabIndex={href ? 0 : -1}
                      href={href ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-7 grid h-12 w-12 shrink-0 place-items-center rounded-full border border-border text-primary ${href ? "hover:bg-primary-soft" : "pointer-events-none opacity-40"}`}
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    Toque no ícone para conferir seu perfil.
                  </p>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
