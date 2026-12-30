"use client";
import {
  BadgeCheck,
  BookOpen,
  Camera,
  ExternalLink,
  Eye,
  EyeOff,
  FileVideo,
  Filter,
  Loader2,
  MapPin,
  PencilLine,
  Trash2,
  UploadCloud,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActionableCoachMark } from "@/components/onboarding/actionable-coach-mark";
import { AppPageHeader } from "@/components/ui/app-page-header";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingState } from "@/components/ui/loading-state";
import { VerticalVideoPlayer } from "@/components/ui/vertical-video-player";
import { EditCaptionMenuItem } from "@/components/video-captions/edit-menu-item";
import { cn } from "@/lib/utils";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import { AcademicFormationSection } from "../components/academic-formation-section";
import { CityField } from "../components/avatar-city-fields";
import { AvatarEditor } from "../components/avatar-editor";
import { BooleanBenefit, CatalogTagField, ChipPicker } from "../components/catalog-fields";
import { ProfileActionDialog } from "../components/profile-action-dialog";
import { ProfileChangeConfirmations } from "../components/profile-change-confirmations";
import { ProfileDraftPreview } from "../components/profile-draft-preview";
import { ProfileImagesPreview } from "../components/profile-images-preview";
import { ProfilePublicationStatus } from "../components/profile-publication-status";
import { SectionCard, VideoRemovalConfirmationModal } from "../components/profile-setup-shell";
import { ProfileVideoReadRecovery } from "../components/profile-video-read-recovery";
import { ProfileVideoUploadProgress } from "../components/profile-video-upload-progress";
import { SocialSharingFields } from "../components/social-sharing-fields";
import { useProfessionalProfileSetupController } from "../hooks/use-professional-profile-setup-controller";
import { useProfileHeader } from "../hooks/use-profile-header";
import { useProfileLeaveGuard } from "../hooks/use-profile-leave-guard";
import { getProfileChecklist } from "../modules/profile-checklist";
import {
  PROFESSIONAL_PROFILE_MENU_HREF,
  PSYCHOLOGIST_PROFILE_VIDEO_TIP_SELECTOR,
  resolveApiError,
} from "../modules/profile-setup-support";
import { WEEKDAY_OPTIONS } from "../options";
export const ProfessionalProfileSetupLogic = () => {
  const controller = useProfessionalProfileSetupController();
  const {
    Form,
    addressCity,
    addressState,
    approachIdsError,
    availableDaysError,
    canUploadVideo,
    cancelVideoUpload,
    cityOptions,
    confirmVideoRemoval,
    deleteVideo,
    form,
    handleVideoActionsToggle,
    handleVideoChange,
    handleVideoCoverChange,
    handleVideoCoverRequest,
    handleVideoRemoval,
    handleVideoUploadCardClick,
    isSubmitting,
    languagesError,
    lockedCrpRegionFieldProps,
    lockedIdentityFieldProps,
    openVideoFilePicker,
    orderedApproachOptions,
    orderedLanguageOptions,
    orderedServiceOptions,
    orderedSpecialtyGroups,
    orderedTargetAudienceOptions,
    profile,
    published,
    renderField,
    selectedApproaches,
    selectedDays,
    selectedLanguages,
    selectedServices,
    selectedSpecialties,
    selectedTargets,
    serviceIdsError,
    setArrayValue,
    setCatalogValue,
    setShowProfileVideoTip,
    setVideoActionsOpen,
    setVideoNeedsReadableFile,
    specialtyIdsError,
    setVideoRemovalConfirmOpen,
    showProfileVideoTip,
    submit,
    targetAudienceError,
    uploadVideoCover,
    videoActionsOpen,
    videoCoverInputRef,
    videoCoverSrc,
    videoInputRef,
    videoNeedsReadableFile,
    videoRemovalConfirmOpen,
    videoSrc,
    videoUploadLimitMb,
    videoUploadBusy,
    videoUploadPhase,
    videoUploadProgress,
    whatsappUrl,
  } = controller;
  const headerHidden = useProfileHeader();
  const [previewOpen, setPreviewOpen] = useState(false);
  const leaveGuard = useProfileLeaveGuard(form.isDirty, isSubmitting);
  const checklist = getProfileChecklist(form.hook.watch(), {
    video: Boolean(videoSrc),
    avatar: Boolean(controller.visibleAvatarSrc),
    cover: Boolean(controller.visibleCoverImageSrc),
  });
  return (
    <PrivateTemplate
      desktopSidebarDefaultCollapsed
      showHeader={false}
      showMobileNavigation={false}
      showNavigation
    >
      {showProfileVideoTip ? (
        <ActionableCoachMark
          onDismiss={() => setShowProfileVideoTip(false)}
          placement={videoSrc ? "bottom" : "top"}
          targetSelector={PSYCHOLOGIST_PROFILE_VIDEO_TIP_SELECTOR}
          title="Seu vídeo é seu principal destaque"
        >
          <p>
            O vídeo é o elemento principal para destacar seu perfil nos resultados de busca. Ele
            ajuda pacientes a sentirem confiança antes do contato e pode ser decisivo para converter
            uma primeira conversa.
          </p>
        </ActionableCoachMark>
      ) : null}
      <VideoRemovalConfirmationModal
        disabled={deleteVideo.isPending}
        onClose={() => setVideoRemovalConfirmOpen(false)}
        onConfirm={confirmVideoRemoval}
        open={videoRemovalConfirmOpen}
      />
      <ProfileChangeConfirmations controller={controller} />
      <ProfileDraftPreview
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        controller={controller}
      />
      <section className="mx-auto grid w-full max-w-[394px] gap-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:max-w-3xl">
        <ProfileActionDialog
          open={leaveGuard.open}
          title="Alterações não salvas"
          onClose={leaveGuard.cancel}
          onConfirm={async () => {
            if (await controller.saveChanges(false, true)) leaveGuard.leave();
          }}
          confirmLabel="Salvar rascunho e sair"
          disabled={isSubmitting}
          secondary={
            <Button
              type="button"
              variant="ghost"
              onClick={leaveGuard.leave}
              disabled={isSubmitting}
            >
              Descartar e sair
            </Button>
          }
        >
          Salvar como rascunho mantém o perfil oculto para pacientes. Você também pode descartar as
          alterações ou continuar editando.
        </ProfileActionDialog>
        <div
          className={cn(
            "sticky top-[env(safe-area-inset-top)] z-30 transition-transform focus-within:translate-y-0 focus-within:opacity-100 focus-within:pointer-events-auto",
            headerHidden && "-translate-y-[calc(100%+2rem)] opacity-0 pointer-events-none",
          )}
        >
          <AppPageHeader
            backHref={PROFESSIONAL_PROFILE_MENU_HREF}
            backLabel="Voltar ao perfil"
            onRightAction={() => setPreviewOpen(true)}
            rightActionIcon={<Eye className="h-5 w-5" aria-hidden="true" />}
            rightActionLabel="Visualizar prévia do perfil"
            title="Editar perfil"
            className="h-[52px] md:h-14 [&_a]:relative [&_a]:before:absolute [&_a]:before:-inset-0.5"
          />
        </div>
        {profile.data ? (
          <ProfilePublicationStatus
            checklist={checklist}
            published={published}
            active={Boolean(profile.data.activation.active)}
            onActivate={() => void controller.requestVisibility()}
            disabled={isSubmitting}
            detailsRef={controller.publicationDetailsRef}
          />
        ) : null}
        <ProfileImagesPreview controller={controller} />
        <AvatarEditor controller={controller} />
        {profile.isLoading ? <LoadingState label="Carregando perfil profissional" /> : null}
        {profile.isError ? (
          <InlineAlert title="Não foi possível carregar o perfil" variant="error">
            {resolveApiError(profile.error)}
          </InlineAlert>
        ) : null}

        {profile.data ? (
          <Form
            className="lectum-profile-fields grid gap-4"
            {...form.formProps}
            fields={[]}
            id="free-profile-form"
            onSubmit={submit}
          >
            <SectionCard icon={UserRound} title="Informações básicas">
              <div className="grid gap-4">
                <div className="grid gap-3">
                  <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
                    {renderField("professional_first_name")}
                    {renderField("professional_last_name")}
                  </div>
                  {renderField("cpf", lockedIdentityFieldProps)}
                  {renderField("birthdate")}
                  {renderField("gender")}
                  {renderField("race_color")}
                  {renderField("religion")}
                  {renderField("crp_region", lockedCrpRegionFieldProps)}
                  {renderField("crp_number", lockedIdentityFieldProps)}
                </div>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">{renderField("whatsapp")}</div>
                  <a
                    aria-label="Testar link do WhatsApp"
                    className={cn(
                      "mt-7 inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-border px-3 text-xs font-semibold text-primary transition hover:bg-primary-soft",
                      !whatsappUrl && "pointer-events-none opacity-40",
                    )}
                    href={whatsappUrl || "#"}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    Testar link
                  </a>
                </div>
              </div>
            </SectionCard>
            <SectionCard icon={BookOpen} title="Apresentação">
              <div className="grid gap-4">
                {renderField("headline")}
                {renderField("bio")}
                {canUploadVideo ? (
                  <div
                    className="rounded-2xl border border-border bg-surface-muted p-4"
                    data-profile-field="profile_video"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface text-primary shadow-sm">
                          <FileVideo className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold leading-5 text-foreground">
                            Vídeo de Apresentação <span className="text-danger">*</span>
                          </p>
                        </div>
                      </div>
                      {videoSrc ? (
                        <div className="relative shrink-0">
                          <button
                            aria-expanded={videoActionsOpen}
                            aria-haspopup="menu"
                            aria-label="Editar vídeo de apresentação"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-primary transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-60"
                            disabled={
                              videoUploadBusy || uploadVideoCover.isPending || deleteVideo.isPending
                            }
                            data-psychologist-tip-target={videoSrc ? "profile-video" : undefined}
                            onClick={handleVideoActionsToggle}
                            type="button"
                          >
                            <PencilLine className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {videoActionsOpen ? (
                            <div
                              className="absolute right-0 top-11 z-20 w-64 overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-[var(--lectum-shadow-soft)]"
                              role="menu"
                            >
                              <EditCaptionMenuItem reference={videoSrc} />
                              <button
                                className="flex w-full items-center gap-2 px-4 py-3 text-xs font-semibold text-foreground transition hover:bg-primary-soft hover:text-primary disabled:cursor-not-allowed disabled:opacity-45"
                                disabled={
                                  !videoSrc ||
                                  videoUploadBusy ||
                                  uploadVideoCover.isPending ||
                                  deleteVideo.isPending
                                }
                                onClick={handleVideoCoverRequest}
                                role="menuitem"
                                type="button"
                              >
                                <Camera className="h-4 w-4" aria-hidden="true" />
                                Adicionar imagem de capa
                              </button>
                              <button
                                className="flex w-full items-center gap-2 px-4 py-3 text-xs font-semibold text-foreground transition hover:bg-primary-soft hover:text-primary disabled:cursor-not-allowed disabled:opacity-45"
                                disabled={videoUploadBusy || uploadVideoCover.isPending}
                                onClick={openVideoFilePicker}
                                role="menuitem"
                                type="button"
                              >
                                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                                Trocar vídeo
                              </button>
                              <button
                                className="flex w-full items-center gap-2 px-4 py-3 text-xs font-semibold text-danger transition hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-45"
                                disabled={
                                  !videoSrc ||
                                  videoUploadBusy ||
                                  uploadVideoCover.isPending ||
                                  deleteVideo.isPending
                                }
                                onClick={handleVideoRemoval}
                                role="menuitem"
                                type="button"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                Excluir vídeo
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    <p className="mt-3 w-full text-xs leading-5 text-muted">
                      {videoUploadLimitMb
                        ? `Envie um vídeo vertical de até ${videoUploadLimitMb}MB. `
                        : "Envie um vídeo vertical. "}
                      Ele é obrigatório para publicar o perfil e aparecer na área pública da Lectum.
                    </p>
                    {videoUploadPhase ? (
                      <ProfileVideoUploadProgress
                        onCancel={cancelVideoUpload}
                        phase={videoUploadPhase}
                        progress={videoUploadProgress}
                      />
                    ) : null}
                    {videoNeedsReadableFile ? (
                      <ProfileVideoReadRecovery
                        disabled={videoUploadBusy}
                        fileInputRef={videoInputRef}
                        onCloseGuidance={() => {
                          setShowProfileVideoTip(false);
                          setVideoActionsOpen(false);
                        }}
                        onDiscard={() => setVideoNeedsReadableFile(false)}
                      />
                    ) : null}
                    {videoSrc ? (
                      <VerticalVideoPlayer
                        className="mt-4 w-full rounded-2xl md:mx-auto md:max-w-[390px] md:rounded-[22px] lg:max-w-[300px]"
                        poster={videoCoverSrc || undefined}
                        src={videoSrc}
                        title="Pré-visualização do vídeo de apresentação"
                      />
                    ) : (
                      <button
                        className="mt-4 grid min-h-32 w-full place-items-center rounded-2xl border border-dashed border-border bg-surface px-4 py-6 text-center transition hover:border-primary hover:bg-primary-soft/40 disabled:cursor-not-allowed disabled:opacity-60"
                        disabled={videoUploadBusy}
                        data-psychologist-tip-target={!videoSrc ? "profile-video" : undefined}
                        onClick={handleVideoUploadCardClick}
                        type="button"
                      >
                        <span>
                          {videoUploadBusy ? (
                            <Loader2
                              className="mx-auto h-8 w-8 animate-spin text-primary"
                              aria-hidden="true"
                            />
                          ) : (
                            <UploadCloud
                              className="mx-auto h-8 w-8 text-primary"
                              aria-hidden="true"
                            />
                          )}
                          <span className="mt-3 block text-sm font-bold text-foreground">
                            {videoUploadBusy
                              ? "Preparando vídeo..."
                              : "Toque para enviar seu vídeo"}
                          </span>
                          <span className="mt-1 block text-xs text-muted">MP4, MOV ou WebM.</span>
                        </span>
                      </button>
                    )}
                    <input
                      accept="video/mp4,video/webm,video/quicktime"
                      className="hidden"
                      onChange={handleVideoChange}
                      ref={videoInputRef}
                      type="file"
                    />
                    <input
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleVideoCoverChange}
                      ref={videoCoverInputRef}
                      type="file"
                    />
                  </div>
                ) : (
                  <div
                    className="rounded-2xl border border-dashed border-border bg-surface-muted p-4 text-center opacity-80"
                    data-profile-field="profile_video"
                  >
                    <FileVideo className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <p className="mt-2 text-sm font-bold text-foreground">
                      Vídeo de Apresentação <span className="text-danger">*</span>
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted">
                      Upload de vídeo deve estar disponível para todos os planos. Recarregue a
                      página se esta opção não aparecer.
                    </p>
                    <Link
                      className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-primary-soft px-4 py-2 text-xs font-bold text-primary"
                      href="/app/profissional/perfil/configurar"
                    >
                      <UploadCloud className="h-4 w-4" aria-hidden="true" />
                      Atualizar tela
                    </Link>
                  </div>
                )}
              </div>
            </SectionCard>
            <SectionCard icon={Filter} title="Filtros">
              <div className="grid gap-6">
                <CatalogTagField
                  description={
                    profile.data.plan.is_free
                      ? "Selecione até 3 opções. Faça o upgrade para adicionar 10 especialidades."
                      : "Selecione até 10 especialidades."
                  }
                  error={specialtyIdsError}
                  items={profile.data.catalogs.specialties}
                  groupedItems={orderedSpecialtyGroups}
                  limit={profile.data.plan.specialty_limit}
                  name="specialty_ids"
                  onChange={setCatalogValue}
                  placeholder="Adicione uma especialidade..."
                  required
                  selected={selectedSpecialties}
                  title="Especialidades"
                />
                <CatalogTagField
                  description={
                    profile.data.plan.is_free
                      ? "Selecione 1 opção. Faça o upgrade para adicionar várias abordagens."
                      : "Selecione todas as abordagens que fazem parte da sua prática."
                  }
                  error={approachIdsError}
                  items={orderedApproachOptions}
                  limit={profile.data.plan.approach_limit}
                  name="approach_ids"
                  onChange={setCatalogValue}
                  placeholder="Adicione uma abordagem..."
                  required
                  selected={selectedApproaches}
                  title="Abordagens"
                />
                <CatalogTagField
                  description={
                    profile.data.plan.is_free
                      ? "Selecione 1 opção. Faça o upgrade para adicionar todos os serviços."
                      : "Selecione todos os serviços que você oferece."
                  }
                  error={serviceIdsError}
                  items={orderedServiceOptions}
                  limit={profile.data.plan.service_limit}
                  name="service_ids"
                  onChange={setCatalogValue}
                  placeholder="Adicione um serviço..."
                  required
                  selected={selectedServices}
                  title="Serviços"
                />
                <CatalogTagField
                  description="Selecione os públicos que você atende."
                  error={targetAudienceError}
                  items={orderedTargetAudienceOptions}
                  name="target_audience"
                  onChange={setCatalogValue}
                  placeholder="Adicione um público..."
                  required
                  selected={selectedTargets}
                  title="Público"
                  valueKey="slug"
                />
                <CatalogTagField
                  description="Selecione os idiomas do seu atendimento."
                  error={languagesError}
                  items={orderedLanguageOptions}
                  name="languages"
                  onChange={setCatalogValue}
                  placeholder="Adicione um idioma..."
                  required
                  selected={selectedLanguages}
                  title="Idiomas"
                  valueKey="name"
                />
                <div className="grid gap-3">
                  <h3 className="text-sm font-bold text-foreground">Selos e Facilidades</h3>
                  <BooleanBenefit
                    checked={Boolean(
                      !profile.data?.plan.is_free && form.hook.watch("show_experience_tag"),
                    )}
                    disabled={profile.data?.plan.is_free}
                    description="Mostre a tag com o tempo de experiência calculado pelo registro profissional."
                    onChange={(checked) =>
                      form.hook.setValue("show_experience_tag", checked, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    title="Exibir tempo de experiência"
                  />
                  <BooleanBenefit
                    checked={form.hook.watch("discount_first_session")}
                    description="Reduza a barreira do primeiro contato."
                    onChange={(checked) =>
                      form.hook.setValue("discount_first_session", checked, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    title="Desconto na 1ª sessão"
                  />
                  <BooleanBenefit
                    checked={form.hook.watch("social_value")}
                    description="Atenda a população de baixa renda."
                    onChange={(checked) =>
                      form.hook.setValue("social_value", checked, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    title="Valor social"
                  />
                  <BooleanBenefit
                    checked={form.hook.watch("accepts_insurance")}
                    description="Atenda pacientes que possuem planos de saúde."
                    onChange={(checked) =>
                      form.hook.setValue("accepts_insurance", checked, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    title="Aceita Convênios"
                  />
                </div>
              </div>
            </SectionCard>
            <AcademicFormationSection controller={controller} />
            <SectionCard icon={MapPin} title="Atendimento">
              <div className="grid gap-5">
                {renderField("modality")}
                <ChipPicker
                  error={availableDaysError}
                  items={WEEKDAY_OPTIONS}
                  label="Dias com horários disponíveis"
                  name="available_days"
                  onChange={(value) => setArrayValue("available_days", value)}
                  selected={selectedDays}
                />
              </div>
            </SectionCard>
            <SectionCard
              icon={MapPin}
              title="Endereço Profissional"
              description="Para faturamento. Só cidade e estado são públicos."
            >
              <div className="grid gap-4">
                {renderField("address_street")}
                <div className="grid grid-cols-2 gap-3">
                  {renderField("address_number")}
                  {renderField("address_complement")}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {renderField("address_district")}
                  {renderField("address_zip")}
                </div>
                {renderField("address_state", {
                  onChangeCallback: (nextValue) => {
                    if (String(nextValue || "") === String(addressState || "")) return;

                    form.hook.setValue("address_city", "", {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  },
                })}
                <div data-profile-field="address_city">
                  <CityField
                    control={form.hook.control}
                    key={addressState || "sem-estado"}
                    options={cityOptions}
                    selectedValue={addressCity}
                    stateSelected={Boolean(addressState)}
                  />
                </div>
              </div>
            </SectionCard>
            <SocialSharingFields form={form.hook} renderField={renderField} />
            <section className="rounded-[var(--lectum-card-radius)] border border-border bg-surface p-5 shadow-[var(--lectum-shadow-soft)]">
              <div
                className={cn(
                  "flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface-muted p-4 text-left",
                  !published && "border-danger/25 bg-danger/5",
                )}
              >
                <span className="grid min-w-0 gap-2">
                  <span className="block font-bold text-foreground">
                    {published ? "Perfil visível para pacientes" : "Perfil oculto para pacientes"}
                  </span>
                  <span
                    className={cn(
                      "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold",
                      published ? "bg-success/10 text-success" : "bg-danger/10 text-danger",
                    )}
                  >
                    {published ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {published ? "Visível para pacientes" : "Não visível para pacientes"}
                  </span>
                  <span className="block text-sm leading-5 text-muted">
                    Em caso de férias ou agenda lotada, desabilite a visibilidade para pausar a
                    exibição do seu perfil aos pacientes.
                  </span>
                </span>
                <button
                  aria-checked={published}
                  aria-label={
                    published ? "Desativar visibilidade do perfil" : "Ativar visibilidade do perfil"
                  }
                  className={cn(
                    "relative h-8 w-14 shrink-0 rounded-full border border-border bg-border-strong transition focus:outline-none focus:ring-4 focus:ring-primary/10",
                    published && "border-primary bg-primary",
                    !published && "border-danger/30 bg-danger/20 focus:ring-danger/10",
                  )}
                  disabled={isSubmitting}
                  onClick={() => void controller.requestVisibility()}
                  role="switch"
                  type="button"
                >
                  <span
                    className={cn(
                      "absolute top-1 left-1 h-6 w-6 rounded-full bg-surface shadow-sm transition",
                      published && "translate-x-6",
                    )}
                  />
                </button>
              </div>
            </section>
          </Form>
        ) : null}
        {profile.data ? (
          <div className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 rounded-[var(--lectum-card-radius)] bg-surface p-2 shadow-[var(--lectum-shadow-soft)]">
            <p className="mb-1 text-center text-xs text-muted" role="status">
              {form.isDirty ? "Alterações não salvas" : "Salvo"}
            </p>
            <Button
              className="h-14 w-full rounded-full text-base"
              disabled={isSubmitting || !form.isDirty}
              type="submit"
              form="free-profile-form"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <BadgeCheck className="h-4 w-4" aria-hidden="true" />
              )}
              {checklist.required.length ? "Salvar rascunho" : "Salvar alterações"}
            </Button>
          </div>
        ) : null}
      </section>
    </PrivateTemplate>
  );
};
