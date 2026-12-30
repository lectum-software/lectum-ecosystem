"use client";
import { X } from "lucide-react";
import Image from "next/image";
import { useId, useRef } from "react";
import { ExpandableAboutText } from "@/app/app/psychologist/[id]/components/about";
import { Modal } from "@/components/ui/modal";
import { VerticalVideoPlayer } from "@/components/ui/vertical-video-player";
import { formatAcademicPeriod } from "@/utils/academic-period";
import type { ProfessionalProfileSetupController } from "../hooks/use-professional-profile-setup-controller";

export function ProfileDraftPreview({
  open,
  onClose,
  controller,
}: {
  open: boolean;
  onClose: () => void;
  controller: ProfessionalProfileSetupController;
}) {
  const titleId = useId();
  const focus = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement>(null);
  const values = controller.form.hook.watch();
  const name = [values.professional_first_name, values.professional_last_name]
    .filter(Boolean)
    .join(" ");
  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      initialFocusRef={focus}
      returnFocusRef={returnFocus}
    >
      <section className="max-h-[85dvh] w-full max-w-2xl overflow-y-auto rounded-[var(--lectum-card-radius)] border border-border bg-surface text-foreground shadow-[var(--lectum-shadow)]">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
          <div>
            <h2 id={titleId} className="text-base font-bold">
              Prévia do perfil
            </h2>
            <p className="text-xs text-muted">
              Prévia privada das alterações, ainda não publicada.
            </p>
          </div>
          <button
            ref={focus}
            type="button"
            aria-label="Fechar prévia"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-primary-soft"
            onClick={onClose}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>
        {controller.visibleCoverImageSrc ? (
          <div className="relative aspect-[16/6]">
            <Image
              src={controller.visibleCoverImageSrc}
              alt="Capa do perfil"
              fill
              unoptimized
              className="object-cover"
            />
          </div>
        ) : null}
        <div className="grid gap-5 p-5">
          <div className="flex items-center gap-4">
            {controller.visibleAvatarSrc ? (
              <Image
                src={controller.visibleAvatarSrc}
                alt="Foto de perfil"
                width={80}
                height={80}
                unoptimized
                className="h-20 w-20 rounded-full object-cover"
              />
            ) : null}
            <div className="min-w-0">
              <h3 className="break-words text-xl font-bold">{name || "Seu nome"}</h3>
              <p className="text-sm text-muted">
                Psicólogo(a)
                {values.crp_region && values.crp_number
                  ? ` · CRP ${values.crp_region}/${values.crp_number}`
                  : ""}
              </p>
            </div>
          </div>
          {values.headline ? (
            <p className="whitespace-pre-wrap break-words text-sm">{values.headline}</p>
          ) : null}
          {open && controller.videoSrc ? (
            <VerticalVideoPlayer
              src={controller.videoSrc}
              poster={controller.videoCoverSrc || undefined}
              title="Prévia privada do vídeo de apresentação"
              className="max-h-[55dvh] w-full rounded-xl bg-surface-muted"
            />
          ) : null}
          {values.bio ? (
            <div>
              <h3 className="text-base font-bold">Sobre você</h3>
              <ExpandableAboutText text={values.bio} />
            </div>
          ) : null}
          {values.academic_formations.map((item, index) =>
            item.title || item.institution ? (
              <div key={controller.academicFormations.fields[index].id} className="text-sm">
                <p className="font-semibold">{item.title}</p>
                <p className="text-muted">
                  {[item.institution, formatAcademicPeriod(item)].filter(Boolean).join(" · ")}
                </p>
              </div>
            ) : null,
          )}
          {values.address_city || values.address_state ? (
            <p className="text-sm text-muted">
              {[values.address_city, values.address_state].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </div>
      </section>
    </Modal>
  );
}
