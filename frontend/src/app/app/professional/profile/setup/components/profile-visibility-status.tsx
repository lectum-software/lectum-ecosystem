"use client";
import { Bell, CalendarDays, PencilLine } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { toast } from "sonner";
import { usePsychologistFreeProfile } from "@/api/callers/psychologist-free-profile";
import type { VisibilityPreferences } from "@/api/generator/types/visibility-pause";
import { Button } from "@/registry/new-york-v4/ui/button";
import { resolveApiError } from "../modules/profile-setup-support";
import { ProfileActionDialog } from "./profile-action-dialog";
import { ProfilePublicationStatus } from "./profile-publication-status";
import { ProfileVisibilityDialog, visibilityReasons } from "./profile-visibility-dialog";

export function ProfileVisibilityStatus({
  reasonOpen,
  setReasonOpen,
  ...props
}: ComponentProps<typeof ProfilePublicationStatus> & {
  reasonOpen: boolean;
  setReasonOpen: (open: boolean) => void;
}) {
  const { profile, visibilityPreferences } = usePsychologistFreeProfile();
  const pause = profile.data?.visibility_pause;
  const [cancelOpen, setCancelOpen] = useState(false);
  const busy = props.disabled || visibilityPreferences.isPending;
  const save = async (body: VisibilityPreferences, cancel = false) => {
    try {
      await visibilityPreferences.mutateAsync({ body, cancel });
      setReasonOpen(false);
      setCancelOpen(false);
      toast.success(cancel ? "Programação cancelada." : "Preferência salva.");
    } catch (error) {
      toast.error(resolveApiError(error));
    }
  };
  const scheduled = pause?.state === "pending" && pause.dueAt;
  const label = pause?.reason
    ? visibilityReasons[pause.reason as keyof typeof visibilityReasons]
    : null;
  const cancel = () => {
    if (!pause?.reason) return;
    void save(
      {
        pauseId: pause.id,
        revision: pause.revision,
        reason: pause.reason as VisibilityPreferences["reason"],
        note: pause.note ?? "",
        returnDate: null,
        mode: "reminder",
      },
      true,
    );
  };
  return (
    <>
      <ProfilePublicationStatus
        {...props}
        disabled={busy}
        description={
          !props.published && label ? (
            <>
              Motivo: {label}
              {pause?.note ? <span className="mt-1 block break-words">{pause.note}</span> : null}
            </>
          ) : undefined
        }
      >
        {!props.published ? (
          <div className="mt-4 border-t border-danger/20 pt-4">
            {scheduled ? (
              <div className="flex items-start gap-3">
                {pause.mode === "auto" ? (
                  <CalendarDays className="mt-1 h-5 w-5 shrink-0 text-muted" />
                ) : (
                  <Bell className="mt-1 h-5 w-5 shrink-0 text-muted" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold">
                    {pause.mode === "auto" ? "Reativação automática" : "Lembrete"} em{" "}
                    {new Intl.DateTimeFormat("pt-BR", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                      timeZone: "America/Sao_Paulo",
                    }).format(new Date(scheduled))}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {pause.mode === "auto"
                      ? "Seu perfil volta a ficar visível na data de retorno."
                      : "Enviaremos um lembrete e você decide se volta a ficar visível."}
                  </p>
                </div>
              </div>
            ) : null}
            {pause?.state === "blocked" ? (
              <p className="text-sm text-muted">Confira as pendências para reativar seu perfil.</p>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setReasonOpen(true)}
              >
                <PencilLine className="h-4 w-4" />
                {label ? "Alterar" : "Informar motivo ou retorno"}
              </Button>
              {scheduled ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setCancelOpen(true)}
                >
                  {pause.mode === "auto" ? "Cancelar programação" : "Cancelar lembrete"}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </ProfilePublicationStatus>
      {reasonOpen && !props.published ? (
        <ProfileVisibilityDialog
          pause={pause}
          busy={busy}
          onClose={() => setReasonOpen(false)}
          onSave={(body) => void save(body)}
        />
      ) : null}
      <ProfileActionDialog
        open={cancelOpen}
        title="Cancelar a programação?"
        confirmLabel="Confirmar cancelamento"
        onConfirm={cancel}
        onClose={() => setCancelOpen(false)}
        disabled={busy}
      >
        Seu perfil continuará oculto. Você poderá reativá-lo manualmente quando quiser.
      </ProfileActionDialog>
    </>
  );
}
