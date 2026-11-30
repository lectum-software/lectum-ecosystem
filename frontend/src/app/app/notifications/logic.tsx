"use client";

import {
  ArrowUp,
  Bell,
  Bookmark,
  CheckCheck,
  CreditCard,
  Eye,
  Heart,
  MessageSquare,
  Newspaper,
  Settings,
  Share2,
  Star,
  UserRoundPlus,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNotification } from "@/api/callers/notification";
import type { notification as ApiNotification } from "@/api/generator/types";
import { BrowserPushNotice } from "@/components/notifications/browser-push-notice";
import { CourtesyNotificationCard } from "@/components/notifications/courtesy-notification-card";
import { VerificationVideoNotification } from "@/components/notifications/verification-video-notification";
import { EmptyState } from "@/components/ui/empty-state";
import { InfiniteListLoader } from "@/components/ui/infinite-list-loader";
import { LoadingState } from "@/components/ui/loading-state";
import { ReviewsIcon } from "@/components/ui/reviews-icon";
import { SecondaryPageHeader } from "@/components/ui/secondary-page-header";
import { VerifiedBadgeIcon } from "@/components/ui/verified-badge";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { cn } from "@/lib/utils";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import { normalizeSafeInternalRedirect } from "@/utils/safe-redirect";
import { getRelativeTime, groupNotifications } from "./notification-time";
import { WeeklyWhatsappNotification } from "./weekly-whatsapp-notification";

type NotificationItem = ApiNotification;
type NotificationActor = NonNullable<NotificationItem["actor"]>;

type NotificationView = {
  title: string;
  description: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: string;
};

type UserRole = "paciente" | "psicologo" | string | null | undefined;

const PATIENT_NEW_POST_DESCRIPTION =
  "Participe da conversa e acompanhe contribuições de psicólogos e da comunidade.";

const NOTIFICATION_ICON_TONE = "bg-primary-soft text-primary";

const LABELS: Record<string, NotificationView> = {
  depoimentos_pendentes: {
    title: "Recebeu acolhimento? Retribua com uma avaliação.",
    description:
      "Conte como foi sua experiência e ajude a valorizar o trabalho de quem respondeu você.",
    icon: ReviewsIcon,
    tone: NOTIFICATION_ICON_TONE,
  },
  weekly_whatsapp_report: {
    title: "Pacientes adquiridos",
    description: "Quantas agendaram uma consulta?",
    icon: UserRoundPlus,
    tone: NOTIFICATION_ICON_TONE,
  },
  nova_avaliacao: {
    title: "Nova avaliação recebida",
    description: "Clique para ver a avaliação no seu perfil.",
    icon: Star,
    tone: NOTIFICATION_ICON_TONE,
  },
  novo_favorito: {
    title: "Um novo usuário favoritou seu perfil.",
    description: "Seu perfil foi salvo por alguém que pode chamar no WhatsApp.",
    icon: Heart,
    tone: NOTIFICATION_ICON_TONE,
  },
  visualizacao_perfil: {
    title: "Um novo usuário visualizou seu perfil.",
    description: "Acompanhe o interesse pelo seu perfil profissional.",
    icon: Eye,
    tone: NOTIFICATION_ICON_TONE,
  },
  clique_whatsapp: {
    title: "Um novo usuário clicou no seu WhatsApp",
    description: "Registramos um novo contato iniciado pela Lectum.",
    icon: WhatsAppIcon,
    tone: NOTIFICATION_ICON_TONE,
  },
  novo_post: {
    title: "Novo post na comunidade.",
    description: "Responda agora e seja visto primeiro.",
    icon: Newspaper,
    tone: NOTIFICATION_ICON_TONE,
  },
  nova_resposta: {
    title: "Seu post recebeu uma nova resposta.",
    description: "Clique para acompanhar a conversa.",
    icon: MessageSquare,
    tone: NOTIFICATION_ICON_TONE,
  },
  upvote: {
    title: "Seu conteúdo recebeu um novo upvote.",
    description: "Clique para ver o conteúdo em destaque.",
    icon: ArrowUp,
    tone: NOTIFICATION_ICON_TONE,
  },
  downvote: {
    title: "Seu conteúdo recebeu uma nova interação.",
    description: "Acompanhe o desempenho da discussão.",
    icon: ArrowUp,
    tone: NOTIFICATION_ICON_TONE,
  },
  compartilhamento: {
    title: "Seu conteúdo foi compartilhado.",
    description: "Clique para abrir a publicação relacionada.",
    icon: Share2,
    tone: NOTIFICATION_ICON_TONE,
  },
  salvamento: {
    title: "Seu conteúdo foi salvo por um novo usuário.",
    description: "Clique para ver o conteúdo salvo.",
    icon: Bookmark,
    tone: NOTIFICATION_ICON_TONE,
  },
  top_mentor_podium: {
    title: "Você entrou no Top Mentores",
    description: "Veja sua posição no ranking da comunidade.",
    icon: Star,
    tone: NOTIFICATION_ICON_TONE,
  },
  billing_subscription_status: {
    title: "Atualização da sua assinatura",
    description: "Acompanhe a regularização do pagamento.",
    icon: CreditCard,
    tone: NOTIFICATION_ICON_TONE,
  },
};

const fallbackView: NotificationView = {
  title: "Nova notificação",
  description: "Abra para acompanhar a atualização na Lectum.",
  icon: Bell,
  tone: "text-primary bg-primary-soft",
};

const getNotificationView = (messageKey: string | null | undefined, role: UserRole) => {
  const view = LABELS[messageKey ?? ""] ?? fallbackView;

  if (messageKey === "novo_post" && role === "paciente") {
    return {
      ...view,
      description: PATIENT_NEW_POST_DESCRIPTION,
    };
  }

  return view;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

const getStringProp = (value: unknown, key: string) => {
  if (!isRecord(value)) return undefined;

  const prop = value[key];
  return typeof prop === "string" ? prop : undefined;
};

const getNumberProp = (value: unknown, key: string) => {
  if (!isRecord(value)) return undefined;

  const prop = value[key];
  return typeof prop === "number" && Number.isFinite(prop) ? prop : undefined;
};

const getDisplayStringProp = (value: unknown, key: string) => {
  const prop = getStringProp(value, key)?.trim().replace(/\s+/g, " ");

  return prop ? prop.slice(0, 80) : undefined;
};

const topMentorPositionLabel = (position?: number) => {
  if (position === 1) return "Top 1 Mentor";
  if (position === 2) return "Top 2 Mentor";
  if (position === 3) return "Top 3 Mentor";
  return "Top Mentor";
};

const topMentorMedalSrc = (position?: number) => {
  if (position === 1) return "/images/community/top-mentor/gold.svg?v=ribbons-2";
  if (position === 2) return "/images/community/top-mentor/silver.svg?v=ribbons-2";
  if (position === 3) return "/images/community/top-mentor/bronze.svg?v=ribbons-2";
  return null;
};

const getInitials = (name?: string | null) => {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "L";
  if (parts.length === 1) return parts[0]?.slice(0, 2).toUpperCase() ?? "L";

  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
};

const ActorName = ({ actor }: { actor: NotificationActor }) => (
  <strong className="font-extrabold">
    {actor.name}
    {actor.verified ? (
      <VerifiedBadgeIcon
        aria-label="Perfil verificado"
        className="ml-1 inline h-4 w-4 align-[-2px]"
      />
    ) : null}
  </strong>
);

const getActorTitle = (item: NotificationItem, view: NotificationView): ReactNode => {
  const actor = item.actor;

  if (actor && item.message_key === "nova_avaliacao") {
    return (
      <>
        <ActorName actor={actor} /> deixou uma avaliação para você.
      </>
    );
  }

  if (actor && item.message_key === "novo_favorito") {
    return (
      <>
        <ActorName actor={actor} /> favoritou seu perfil.
      </>
    );
  }

  if (actor && item.message_key === "clique_whatsapp") {
    return (
      <>
        <ActorName actor={actor} /> clicou no seu WhatsApp.
      </>
    );
  }

  if (actor && item.message_key === "novo_post") {
    const communityName = getDisplayStringProp(item.message_props, "community_name");

    return (
      <>
        <ActorName actor={actor} /> postou{" "}
        {communityName ? <>em {communityName}</> : "na comunidade"}.
      </>
    );
  }

  if (actor && item.message_key === "nova_resposta") {
    const replyTarget = getStringProp(item.message_props, "parent_reply_id")
      ? "comentário"
      : "post";

    return (
      <>
        <ActorName actor={actor} /> respondeu ao seu {replyTarget}.
      </>
    );
  }

  if (item.message_key === "top_mentor_podium") {
    const communityName = getDisplayStringProp(item.message_props, "community_name");
    const position = getNumberProp(item.message_props, "position");

    return communityName ? (
      <>
        Você é o {topMentorPositionLabel(position)} da comunidade <em>{communityName}</em>.
      </>
    ) : (
      "Você entrou no Top Mentores."
    );
  }

  return view.title;
};

type NotificationVisualProps = {
  actor?: NotificationActor | null;
  item: NotificationItem;
  view: NotificationView;
};

const NotificationVisual = ({ actor, item, view }: NotificationVisualProps) => {
  const Icon = view.icon;
  const medalSrc =
    item.message_key === "top_mentor_podium"
      ? topMentorMedalSrc(getNumberProp(item.message_props, "position"))
      : null;

  if (!actor) {
    return (
      <span
        className={cn(
          "mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl",
          !medalSrc && view.tone,
        )}
      >
        {medalSrc ? (
          <Image alt="" height={34} src={medalSrc} width={28} />
        ) : (
          <Icon className="h-5 w-5" aria-hidden={true} />
        )}
      </span>
    );
  }

  return (
    <span className="relative mt-0.5 shrink-0">
      <span className="relative grid h-10 w-10 overflow-hidden rounded-full bg-primary-soft text-sm font-extrabold text-primary ring-1 ring-border/80">
        {actor.avatar ? (
          <Image
            alt=""
            className="rounded-full object-cover object-center"
            fill={true}
            sizes="40px"
            src={actor.avatar}
          />
        ) : (
          <span className="grid h-full w-full place-items-center">{getInitials(actor.name)}</span>
        )}
      </span>

      <span
        className={cn(
          "-bottom-0.5 -right-0.5 absolute grid h-4 w-4 place-items-center rounded-full border-2 border-surface",
          view.tone,
        )}
      >
        <Icon className="h-2.5 w-2.5" aria-hidden={true} />
      </span>
    </span>
  );
};

type NotificationsHeaderActionsProps = {
  hasNotifications: boolean;
  isMarkingAllRead: boolean;
  onMarkAllRead: () => void;
};

const NotificationsHeaderActions = ({
  hasNotifications,
  isMarkingAllRead,
  onMarkAllRead,
}: NotificationsHeaderActionsProps) => {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const handleConfirm = () => {
    setIsConfirmOpen(false);
    onMarkAllRead();
  };

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {hasNotifications ? (
        <>
          <Button
            className="hidden h-10 rounded-full px-4 text-sm font-semibold shadow-none md:inline-flex"
            disabled={isMarkingAllRead}
            onClick={onMarkAllRead}
            type="button"
            variant="outline"
          >
            <CheckCheck className="h-4 w-4" aria-hidden={true} />
            Marcar todas como lidas
          </Button>

          <div className="relative md:hidden">
            <Button
              aria-expanded={isConfirmOpen}
              aria-haspopup="menu"
              aria-label="Opções para marcar notificações como lidas"
              className="h-11 w-11 rounded-full p-0"
              disabled={isMarkingAllRead}
              onClick={() => setIsConfirmOpen((current) => !current)}
              type="button"
              variant="ghost"
            >
              <CheckCheck className="h-5 w-5" aria-hidden={true} />
            </Button>

            {isConfirmOpen ? (
              <div
                className="absolute right-0 top-[calc(100%+8px)] z-30 w-56 rounded-2xl border border-border bg-surface p-1.5 shadow-lectum-soft"
                role="menu"
              >
                <button
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-foreground transition hover:bg-primary-soft hover:text-primary"
                  onClick={handleConfirm}
                  role="menuitem"
                  type="button"
                >
                  <CheckCheck className="h-4 w-4" aria-hidden={true} />
                  Marcar todas como lidas
                </button>
              </div>
            ) : null}
          </div>
        </>
      ) : null}

      <Button asChild className="h-11 w-11 rounded-full p-0" type="button" variant="ghost">
        <Link aria-label="Configurações de notificações" href="/app/configuracoes/notificacoes">
          <Settings className="h-6 w-6" aria-hidden={true} />
        </Link>
      </Button>
    </div>
  );
};

export const NotificationsLogic = () => {
  const sessionRole = useAppSelector((state) => state.user?.role);
  const hasAuthToken = useAuthTokenPresence();
  const hasMarkedNotificationsSeenRef = useRef(false);
  const { index, update, clean, seen } = useNotification({ enabledIndex: hasAuthToken });
  const items = useMemo(
    () => index.data?.pages.flatMap((page) => page.data) ?? [],
    [index.data?.pages],
  );
  const groups = useMemo(() => groupNotifications(items), [items]);

  useEffect(() => {
    if (hasMarkedNotificationsSeenRef.current) return;
    if (!hasAuthToken || index.isLoading || index.isError || seen.isPending) return;

    hasMarkedNotificationsSeenRef.current = true;
    seen.mutate();
  }, [hasAuthToken, index.isError, index.isLoading, seen]);

  const renderItem = (item: NotificationItem) => {
    if (item.message_key === "courtesy_expiring") {
      return (
        <li key={item.id}>
          <CourtesyNotificationCard
            title={
              getStringProp(item.message_props, "title") || "Sua cortesia está chegando ao fim"
            }
            body={getStringProp(item.message_props, "body") || "Confira sua assinatura na Lectum."}
            href={item.redirect}
            read={Boolean(item.read)}
            time={getRelativeTime(item.createdAt)}
            onRead={() => {
              if (!item.read && item.id) update.mutate({ id: item.id, read: true });
            }}
          />
        </li>
      );
    }
    if (item.message_key === "weekly_whatsapp_report") {
      return (
        <li key={item.id}>
          <WeeklyWhatsappNotification
            startLabel={getStringProp(item.message_props, "start_label")}
            endLabel={getStringProp(item.message_props, "end_label")}
            peopleCount={getNumberProp(item.message_props, "people_count")}
            answered={Boolean(item.read)}
            href={normalizeSafeInternalRedirect(item.redirect)}
            relativeTime={getRelativeTime(item.createdAt)}
          />
        </li>
      );
    }
    const view = getNotificationView(item.message_key, sessionRole);
    const title = getActorTitle(item, view);
    const markAsRead = () => {
      if (item.message_key === "weekly_whatsapp_report") return;
      if (!item.read && item.id) {
        update.mutate({ id: item.id, read: true });
      }
    };
    const content = (
      <>
        <NotificationVisual actor={item.actor} item={item} view={view} />

        <span className="min-w-0 flex-1 border-b border-border/70 pb-4">
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              {item.message_key === "top_mentor_podium" ? (
                <>
                  <span className="block text-[15px] font-bold leading-5 text-foreground">
                    Parabéns! 🎉
                  </span>
                  <span className="mt-1 block text-sm text-foreground/80">{title}</span>
                </>
              ) : (
                <span className="block text-[15px] font-normal leading-5 text-foreground">
                  {title}
                </span>
              )}
            </span>

            {!item.read ? (
              <span className="mt-1 inline-flex shrink-0 items-center">
                <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden={true} />
                <span className="sr-only">Não lida</span>
              </span>
            ) : null}
          </span>

          <span className="mt-1.5 block text-xs font-medium text-subtle">
            {getRelativeTime(item.createdAt)}
          </span>
        </span>
      </>
    );
    const className = cn(
      "group flex w-full items-start gap-4 rounded-3xl border border-transparent px-3 py-3 text-left transition hover:bg-surface-muted/70",
    );
    const redirect = normalizeSafeInternalRedirect(item.redirect);

    return (
      <li key={item.id}>
        {redirect ? (
          <Link className={className} href={redirect} onClick={markAsRead}>
            {content}
          </Link>
        ) : (
          <button className={className} onClick={markAsRead} type="button">
            {content}
          </button>
        )}
      </li>
    );
  };

  return (
    <PrivateTemplate allowAnonymous>
      <section className="mx-auto w-full max-w-[430px] py-5 md:max-w-2xl md:px-5 md:py-8">
        <SecondaryPageHeader
          action={
            hasAuthToken ? (
              <NotificationsHeaderActions
                hasNotifications={items.length > 0}
                isMarkingAllRead={clean.isPending}
                onMarkAllRead={() => clean.mutate()}
              />
            ) : undefined
          }
          className="mb-4 px-5 md:px-0"
          title="Notificações"
        />

        <BrowserPushNotice />
        <div className="rounded-[var(--lectum-card-radius)] border border-border bg-surface p-3 shadow-sm">
          {!hasAuthToken ? null : index.isLoading ? (
            <LoadingState className="py-10" />
          ) : index.isError && !index.data ? (
            <EmptyState
              description="Não foi possível carregar suas notificações agora. Tente novamente em instantes."
              icon={Bell}
              title="Erro ao carregar"
            />
          ) : items.length === 0 ? null : (
            <div className="grid gap-8">
              {groups.today.length > 0 ? (
                <section aria-labelledby="notifications-today">
                  <h2
                    className="mb-2 px-3 text-sm font-extrabold text-foreground"
                    id="notifications-today"
                  >
                    Hoje
                  </h2>
                  <ul>{groups.today.map(renderItem)}</ul>
                </section>
              ) : null}

              {groups.previous.length > 0 ? (
                <section aria-labelledby="notifications-previous">
                  <h2
                    className="mb-2 px-3 text-sm font-extrabold text-foreground"
                    id="notifications-previous"
                  >
                    Anteriores
                  </h2>
                  <ul>{groups.previous.map(renderItem)}</ul>
                </section>
              ) : null}
            </div>
          )}
          {!hasAuthToken || (!index.isLoading && !index.isError && !index.hasNextPage) ? (
            <VerificationVideoNotification />
          ) : null}
        </div>
        {hasAuthToken ? (
          <InfiniteListLoader
            hasNextPage={index.hasNextPage}
            isFetching={index.isFetching && !index.isLoading}
            isError={index.isError}
            label="Carregando notificações"
            onLoadMore={index.fetchNextPage}
            onRetry={index.isFetchNextPageError ? index.fetchNextPage : index.refetch}
          />
        ) : null}
      </section>
    </PrivateTemplate>
  );
};
