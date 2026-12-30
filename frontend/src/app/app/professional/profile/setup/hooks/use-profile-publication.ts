"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { usePsychologistFreeProfile } from "@/api/callers/psychologist-free-profile";
import {
  handleProfileSetupInvalidSubmit,
  resolveApiError,
  toFreeProfessionalProfilePayload,
} from "../modules/profile-setup-support";
import { freeProfileSchema, type useFreeProfileForm } from "../use-form";

type ProfileApi = ReturnType<typeof usePsychologistFreeProfile>;
export function useProfilePublication({
  form,
  profile,
  update,
  saveDraft,
  hideProfile,
  isSubmitting,
  published,
  videoSrc,
  shouldLockProfessionalIdentityFields,
}: Pick<ProfileApi, "profile" | "update" | "saveDraft" | "hideProfile"> & {
  form: ReturnType<typeof useFreeProfileForm>;
  isSubmitting: boolean;
  published: boolean;
  videoSrc: string | null;
  shouldLockProfessionalIdentityFields: boolean;
}) {
  const publicationDetailsRef = useRef<HTMLDetailsElement>(null);
  const savingRef = useRef(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [visibilityReasonOpen, setVisibilityReasonOpen] = useState(false);
  const saveChanges = async (publish = false, forceDraft = false) => {
    if (isSubmitting || savingRef.current) return false;
    const snapshot = form.hook.getValues();
    const parsed = freeProfileSchema.safeParse(snapshot);
    if (publish && (!parsed.success || !videoSrc)) {
      if (publicationDetailsRef.current) publicationDetailsRef.current.open = true;
      await form.hook.trigger();
      if (!videoSrc) toast.error("Adicione um vídeo de apresentação antes de publicar.");
      else handleProfileSetupInvalidSubmit(form.hook.formState.errors);
      return false;
    }
    try {
      savingRef.current = true;
      const nextPublished =
        !forceDraft && (publish || (published && parsed.success && Boolean(videoSrc)));
      if (forceDraft || !parsed.success || !videoSrc) {
        await saveDraft.mutateAsync(snapshot);
        await form.hook.trigger();
        toast.success("Rascunho salvo. O perfil permanece oculto para pacientes.");
      } else {
        await update.mutateAsync(
          toFreeProfessionalProfilePayload(
            { ...parsed.data, published: nextPublished },
            profile.data,
            shouldLockProfessionalIdentityFields,
          ),
        );
        toast.success(publish ? "Perfil publicado" : "Alterações salvas");
      }
      const current = form.hook.getValues();
      form.hook.reset(
        { ...snapshot, published: nextPublished },
        {
          keepValues: JSON.stringify(current) !== JSON.stringify(snapshot),
          keepErrors: !parsed.success,
        },
      );
      setPublishConfirmOpen(false);
      return true;
    } catch (error) {
      toast.error(resolveApiError(error));
      return false;
    } finally {
      savingRef.current = false;
    }
  };
  const requestVisibility = async () => {
    if (isSubmitting) return;
    if (published) {
      try {
        await hideProfile.mutateAsync();
        form.hook.setValue("published", false);
        setVisibilityReasonOpen(true);
        toast.success("Perfil oculto para pacientes");
      } catch (error) {
        toast.error(resolveApiError(error));
      }
      return;
    }
    if (!freeProfileSchema.safeParse(form.hook.getValues()).success || !videoSrc) {
      if (publicationDetailsRef.current) {
        publicationDetailsRef.current.open = true;
        publicationDetailsRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      await form.hook.trigger();
      toast.info("Confira os itens pendentes para publicar seu perfil.");
      return;
    }
    setPublishConfirmOpen(true);
  };
  const submit = (event?: { preventDefault: () => void }) => {
    event?.preventDefault();
    void saveChanges();
  };

  return {
    visibilityReasonOpen,
    setVisibilityReasonOpen,
    publicationDetailsRef,
    publishConfirmOpen,
    setPublishConfirmOpen,
    requestVisibility,
    saveChanges,
    submit,
  };
}
