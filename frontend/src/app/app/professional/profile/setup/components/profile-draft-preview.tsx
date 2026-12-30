"use client";
import { useId, useRef } from "react";
import { useDirectoryPsychologist } from "@/api/callers/directory";
import { PsychologistProfileLogic } from "@/app/app/psychologist/[id]/psychologist-profile";
import { Modal } from "@/components/ui/modal";
import type { ProfessionalProfileSetupController } from "../hooks/use-professional-profile-setup-controller";
import { buildProfilePreview } from "../modules/profile-preview";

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
  const focus = useRef<HTMLElement>(null);
  const returnFocus = useRef<HTMLElement>(null);
  const values = controller.form.hook.watch();
  const data = controller.profile.data;
  const publicProfile = useDirectoryPsychologist(data?.user.id ?? "", open);
  if (!open || !data) return null;
  const profile = buildProfilePreview(
    data,
    values,
    {
      avatar: controller.visibleAvatarSrc,
      cover: controller.visibleCoverImageSrc,
      video: controller.videoSrc,
      poster: controller.videoCoverSrc,
    },
    publicProfile.data,
  );
  return (
    <Modal
      open
      onClose={onClose}
      labelledBy={titleId}
      initialFocusRef={focus}
      returnFocusRef={returnFocus}
      className="!p-0 !bg-background open:!block"
    >
      <h2 id={titleId} className="sr-only">
        Prévia do perfil
      </h2>
      <PsychologistProfileLogic previewProfile={profile} onPreviewClose={onClose} />
    </Modal>
  );
}
