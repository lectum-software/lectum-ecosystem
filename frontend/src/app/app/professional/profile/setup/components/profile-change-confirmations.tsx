"use client";
import type { ProfessionalProfileSetupController } from "../hooks/use-professional-profile-setup-controller";
import { ProfileActionDialog } from "./profile-action-dialog";
export function ProfileChangeConfirmations({
  controller,
}: {
  controller: ProfessionalProfileSetupController;
}) {
  return (
    <>
      <ProfileActionDialog
        open={controller.publishConfirmOpen}
        title="Publicar perfil?"
        onClose={() => controller.setPublishConfirmOpen(false)}
        onConfirm={() => void controller.saveChanges(true)}
        confirmLabel={controller.form.isDirty ? "Salvar alterações e publicar" : "Publicar perfil"}
        disabled={controller.isSubmitting}
      >
        Seu perfil ficará visível para pacientes e poderá receber contatos pelo WhatsApp.
      </ProfileActionDialog>
      <ProfileActionDialog
        open={Boolean(controller.removingImage)}
        title={controller.removingImage === "avatar" ? "Excluir foto de perfil?" : "Excluir capa?"}
        onClose={() => controller.setRemovingImage(null)}
        onConfirm={controller.confirmImageRemoval}
        confirmLabel="Excluir"
        disabled={controller.isSubmitting}
      >
        A imagem será removida do seu perfil.
      </ProfileActionDialog>
    </>
  );
}
