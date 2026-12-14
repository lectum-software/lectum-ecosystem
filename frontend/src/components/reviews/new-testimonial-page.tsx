"use client";

import { ArrowLeft, MessageCircle, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useReviewEligibility } from "@/api/callers/reviews";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingState } from "@/components/ui/loading-state";
import { VerifiedBadgeIcon } from "@/components/ui/verified-badge";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import { formatCrpLabel } from "@/utils/crp";
import { isPublicMediaUrl, resolvePublicMediaUrl } from "@/utils/media";
import { TestimonialForm } from "./testimonial-form";
import { TestimonialComposer } from "./testimonials-sheet";

const unavailableReason = (reason?: string) => {
  if (reason === "already_reviewed")
    return "Você já deixou uma avaliação para este psicólogo. Você pode editá-la em Minhas avaliações.";
  if (reason === "own_profile") return "Não é possível deixar uma avaliação no próprio perfil.";
  if (reason === "professional_plan_required")
    return "Este psicólogo não está recebendo novas avaliações no momento.";
  if (reason === "patient_required") return "Somente pacientes podem publicar avaliações.";
  return "Este perfil não está disponível para receber avaliações.";
};

export const NewTestimonialPage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const psychologistId = searchParams.get("psychologist_id") || searchParams.get("id") || "";
  const modal = searchParams.get("view") === "modal";
  const hasToken = useAuthTokenPresence();
  const user = useAppSelector((state) => state.user);
  const isPatient = user?.role === "paciente";
  const eligibility = useReviewEligibility(psychologistId, hasToken && isPatient);
  const professional = eligibility.data;
  const avatar = resolvePublicMediaUrl(professional?.psychologist_avatar ?? null);
  const profileHref = `/psicologos/${encodeURIComponent(psychologistId)}`;

  return (
    <PrivateTemplate>
      <section className="mx-auto grid w-full max-w-xl gap-5">
        <header className="flex items-center gap-3">
          <Button asChild variant="ghost" className="h-10 w-10 shrink-0 p-0">
            <Link aria-label="Voltar" href={psychologistId ? profileHref : "/psicologos"}>
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <h1 className="text-xl font-bold">Avaliar</h1>
        </header>

        {!psychologistId ? (
          <EmptyState
            icon={UserRound}
            title="Escolha um psicólogo"
            description="Abra o perfil do psicólogo para deixar sua avaliação."
            action={
              <Button asChild>
                <Link href="/psicologos">Buscar psicólogos</Link>
              </Button>
            }
          />
        ) : !hasToken ? (
          <EmptyState
            icon={UserRound}
            title="Entre para deixar sua avaliação"
            description="Use sua conta de paciente para compartilhar sua experiência."
            action={
              <Button asChild>
                <Link
                  href={`/auth/login?redirectTo=${encodeURIComponent(`/app/avaliacoes/nova?psychologist_id=${encodeURIComponent(psychologistId)}${modal ? "&view=modal" : ""}`)}`}
                >
                  Entrar
                </Link>
              </Button>
            }
          />
        ) : !user || (isPatient && eligibility.isLoading) ? (
          <LoadingState label="Carregando profissional" />
        ) : !isPatient ? (
          <EmptyState
            icon={MessageCircle}
            title="Publicação disponível para pacientes"
            description={unavailableReason("patient_required")}
          />
        ) : eligibility.isError ? (
          <InlineAlert title="Não foi possível verificar" variant="error">
            <p>Não foi possível carregar o profissional agora.</p>
            <Button variant="ghost" onClick={() => eligibility.refetch()}>
              Tentar novamente
            </Button>
          </InlineAlert>
        ) : professional?.eligible ? (
          modal ? (
            <TestimonialComposer
              psychologistId={psychologistId}
              name={professional.psychologist_name}
              open
              onClose={() => router.replace("/app/avaliacoes")}
            />
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-border pb-5">
                <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-primary-soft text-primary">
                  {avatar ? (
                    <Image
                      alt={`Foto de ${professional.psychologist_name}`}
                      src={avatar}
                      fill
                      sizes="48px"
                      className="object-cover"
                      unoptimized={isPublicMediaUrl(professional.psychologist_avatar)}
                    />
                  ) : (
                    <UserRound className="size-6" aria-hidden />
                  )}
                </span>
                <div className="min-w-0">
                  <h2 className="flex items-center gap-1.5 font-semibold">
                    <span className="min-w-0 break-words">{professional.psychologist_name}</span>
                    {professional.psychologist_verified ? (
                      <VerifiedBadgeIcon
                        className="size-4 shrink-0"
                        aria-label="Perfil verificado"
                      />
                    ) : null}
                  </h2>
                  <p className="text-sm text-muted">
                    {professional.psychologist_gender?.toLowerCase() === "feminino"
                      ? "Psicóloga"
                      : "Psicólogo"}{" "}
                    · {formatCrpLabel(professional.psychologist_crp)}
                  </p>
                </div>
              </div>
              <TestimonialForm
                key={psychologistId}
                psychologistId={psychologistId}
                onSuccess={() =>
                  router.replace(
                    `/app/avaliacoes/sucesso?psychologist_id=${encodeURIComponent(psychologistId)}`,
                  )
                }
              />
            </>
          )
        ) : professional ? (
          <EmptyState
            icon={MessageCircle}
            title={
              professional.reason === "already_reviewed"
                ? "Avaliação já publicada"
                : "Avaliação indisponível"
            }
            description={unavailableReason(professional.reason)}
            action={
              <Button asChild variant="outline">
                <Link
                  href={
                    professional.reason === "already_reviewed" ? "/app/avaliacoes" : profileHref
                  }
                >
                  {professional.reason === "already_reviewed" ? "Minhas avaliações" : "Ver perfil"}
                </Link>
              </Button>
            }
          />
        ) : null}
      </section>
    </PrivateTemplate>
  );
};
