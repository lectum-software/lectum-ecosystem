"use client";

import { Pencil, RotateCcw } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { toast } from "sonner";
import { useFeedCommunityOptions } from "@/api/callers/community";
import { useDirectoryPsychologist } from "@/api/callers/directory";
import { AppPageHeader } from "@/components/ui/app-page-header";
import { LoadingState } from "@/components/ui/loading-state";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import { LearningResetSection } from "./learning-reset-section";
import { ThemePreferenceEditor } from "./theme-preference-editor";
import { useContentPreferenceActions } from "./use-content-preference-actions";
import { usePreferencesSettings } from "./use-preferences-settings";

function PreferenceBlock({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-[var(--lectum-card-radius)] border border-border bg-surface p-5 shadow-[var(--lectum-shadow-soft)] sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="min-w-0 text-base font-extrabold text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function RestorePreference({
  kind,
  id,
  label,
}: {
  kind: "professional" | "theme";
  id: string;
  label: string;
}) {
  const actions = useContentPreferenceActions();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border py-3 last:border-0">
      <span className="min-w-0 break-words text-sm font-semibold text-foreground">{label}</span>
      <button
        type="button"
        disabled={!actions.ready || busy}
        aria-label={`Restaurar ${label}`}
        className="flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold text-primary disabled:opacity-60"
        onClick={() => {
          if (locked.current) return;
          locked.current = true;
          setBusy(true);
          void actions
            .save(kind, id, false)
            .then(
              () => toast.success("Preferência restaurada."),
              () => toast.error("Não foi possível restaurar. Tente novamente."),
            )
            .finally(() => {
              locked.current = false;
              setBusy(false);
            });
        }}
      >
        <RotateCcw className="h-4 w-4" aria-hidden />
        {busy ? "Restaurando..." : "Restaurar"}
      </button>
    </div>
  );
}

function HiddenProfessional({ id }: { id: string }) {
  const profile = useDirectoryPsychologist(id);
  return (
    <RestorePreference
      kind="professional"
      id={id}
      label={
        profile.data?.name ||
        (profile.isPending ? "Carregando profissional..." : "Profissional indisponível")
      }
    />
  );
}

function PreferencesSettingsContent() {
  const settings = usePreferencesSettings();
  const catalog = useFeedCommunityOptions();
  const [editor, setEditor] = useState<{
    open: boolean;
    version: number;
    selectedIds: string[];
  } | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const [limit, setLimit] = useState(10);
  if (settings.loading || catalog.isPending)
    return <LoadingState label="Carregando preferências" />;
  if (settings.failed || catalog.isError)
    return (
      <section
        role="alert"
        className="rounded-[var(--lectum-card-radius)] border border-border bg-surface p-5"
      >
        <p className="mb-4 text-sm text-foreground">Não foi possível carregar suas preferências.</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            settings.retry();
            void catalog.refetch();
          }}
        >
          Tentar novamente
        </Button>
      </section>
    );
  const communities = catalog.data ?? [];
  const name = (id: string) =>
    communities.find((item) => item.id === id)?.name ?? "Comunidade indisponível";
  return (
    <div key={settings.owner} className="space-y-4">
      <PreferenceBlock
        title="Temas de interesse"
        action={
          <button
            type="button"
            onClick={() =>
              setEditor((previous) => ({
                open: true,
                version: (previous?.version ?? 0) + 1,
                selectedIds: [...settings.selectedIds],
              }))
            }
            ref={editButton}
            className="flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold text-primary"
          >
            <Pencil className="h-4 w-4" aria-hidden />
            Editar
          </button>
        }
      >
        {settings.selectedIds.length ? (
          <ul className="flex max-h-64 flex-wrap gap-2 overflow-y-auto">
            {settings.selectedIds.map((id) => (
              <li
                key={id}
                className="max-w-full rounded-[var(--lectum-control-radius)] border border-primary bg-primary-soft px-3 py-2 text-sm font-semibold break-words text-primary"
              >
                {name(id)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nenhum tema selecionado.</p>
        )}
      </PreferenceBlock>
      <PreferenceBlock title="Temas que não quero receber">
        {settings.exclusions.communityIds.length ? (
          <div className="max-h-80 overflow-y-auto">
            {settings.exclusions.communityIds.map((id) => (
              <RestorePreference key={id} kind="theme" id={id} label={name(id)} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Nenhum tema ocultado.</p>
        )}
      </PreferenceBlock>
      <PreferenceBlock title="Profissionais ocultados">
        {settings.exclusions.professionalIds.length ? (
          <>
            {settings.exclusions.professionalIds.slice(0, limit).map((id) => (
              <HiddenProfessional key={id} id={id} />
            ))}
            {settings.exclusions.professionalIds.length > limit ? (
              <Button
                type="button"
                variant="ghost"
                className="mt-3"
                onClick={() => setLimit((value) => value + 10)}
              >
                Mostrar mais
              </Button>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted">Nenhum profissional ocultado.</p>
        )}
      </PreferenceBlock>
      <PreferenceBlock title="Histórico de personalização">
        <LearningResetSection />
      </PreferenceBlock>
      {editor ? (
        <ThemePreferenceEditor
          key={editor.version}
          open={editor.open}
          communities={communities}
          selectedIds={editor.selectedIds}
          returnFocusRef={editButton}
          onSave={async (ids) => {
            await settings.save(ids);
            toast.success("Preferências salvas.");
          }}
          onClose={() =>
            setEditor((previous) => (previous ? { ...previous, open: false } : previous))
          }
        />
      ) : null}
    </div>
  );
}

export function PreferencesSettingsPage() {
  const hasToken = useAuthTokenPresence();
  const userId = useAppSelector((state) => state.user?.id ?? null);
  const owner = hasToken ? (userId ?? "loading") : "guest";
  return (
    <PrivateTemplate allowAnonymous showHeader={false}>
      <div className="mx-auto w-full max-w-2xl space-y-5 px-4 py-5 sm:px-6">
        <AppPageHeader title="Preferências de conteúdo" backHref={hasToken ? "/app/perfil" : "/"} />
        <PreferencesSettingsContent key={owner} />
      </div>
    </PrivateTemplate>
  );
}
