import prisma from "@/modules/muse-capture/database";
import { deliveryWriteHealth } from "@/modules/video-measurement/delivery";
import type { Principal } from "../DTOs";
export async function meta(principal: Principal) {
  const [dates] = await prisma.$queryRaw<
    Array<{ first_contact: Date | null; inventory_observed: Date | null }>
  >`
 SELECT (SELECT min(received_at) FROM ai_contact_snapshot) AS first_contact,
 (SELECT min(changed_at) FROM ai_content_catalog) AS inventory_observed`;
  const [history] = await prisma.$queryRaw<
    Array<{ enabled: boolean; enabled_since: Date | null; activation_count: number }>
  >`
    SELECT enabled,enabled_since,activation_count FROM muse_history_coverage WHERE id=1`;
  return {
    rows: 0,
    data: {
      schema_version: "1.0",
      timezone: "America/Sao_Paulo",
      scopes: [`${principal.domain === "search_terms" ? "search-terms" : principal.domain}:read`],
      limits: {
        per_minute: 30,
        per_day: 1000,
        concurrency: 2,
        download_per_minute: 10,
        feed_page_max: 10,
        feed_interval_days: 31,
        feed_daily_interval_days: 366,
        feed_daily_page_max: 100,
        feed_deliveries_per_page_max: null,
        feed_observations_per_page_max: null,
        content_page_max: 100,
        monitoring_page_max: 25,
        monitoring_period_days: [7, 30, 90],
        search_terms_page_max: 100,
        search_terms_retention_days: 730,
        search_terms_fixed_period_days: [7, 28],
        analytics_page_max: 500,
        analytics_interval_days: 31,
        content_updated_since_days: 90,
        cursor_ttl_seconds: 86400,
        download_ttl_seconds: 1800,
        readiness_max_age_seconds: 86400,
      },
      definitions: {
        whatsapp_click: "Registro de contato; não comprova mensagem, conversa ou lead qualificado.",
        canonical_unique:
          "Sessão pseudonimizada + psicólogo + dia civil; fontes legadas nunca são somadas.",
        content_access: "Seleção interna; publicação exige aprovação do proprietário.",
        snapshot:
          "Conteúdo/analytics: revisão da origem, alteração invalida o cursor com 410. Monitoring: fotografia consistente da varredura, mantida no cursor por até 24h; remoção de conta revalidada.",
        null: "Desconhecido/indisponível; diferente de zero observado.",
        timestamps: "ISO 8601; eventos em America/Sao_Paulo, cortes técnicos em UTC.",
      },
      coverage: {
        collection_started_at: null,
        history: {
          enabled: history?.enabled ?? false,
          enabled_since: history?.enabled_since ?? null,
          activation_count: history?.activation_count ?? 0,
          continuity:
            "only_while_enabled; no_reconstructed_backfill; state_observation_is_not_historical_transition",
          checkout_and_confirmed_cancellation_renewal: "stripe_canonical_sources_only",
          profile:
            "profile_and_relationship_writes; catalog_mutations_are_not_profile_completion_events",
        },
        delivery_writer: {
          ...deliveryWriteHealth(),
          basis: "current_process_lifetime_only; lost_on_restart; not_population_loss",
        },
        first_canonical_observed_at: dates.first_contact?.toISOString() ?? null,
        inventory_observed_at: dates.inventory_observed?.toISOString() ?? null,
        historical_status: "awaiting_sanitized_export",
        reference_day: "2026-12-18",
        fields: {
          attribution:
            "Somente entrada observada da sessão e valores permitidos pelo catálogo vigente; sem reconstrução.",
          click_ids:
            "Quatro booleanos observados após permissão; null quando entrada não foi capturada.",
          publication_timestamp:
            "Primeira transição pública registrada após ativação; null sem evidência; não comprova primeira publicação histórica.",
          transcript: "Legendas existentes, prontas e habilitadas; nenhum processamento no GET.",
          download: "Somente evidência persistida de original disponível, válida por 24h.",
          reuse_authorization:
            "Preferência confirmada no perfil; sem confirmação=null. Recusa do perfil ou vídeo bloqueia conteúdo/download.",
          social_sharing:
            "Estado atual: not_answered, authorized ou refused; confirmação não é histórico, @ não comprova titularidade.",
          feed: "Evidência persistida, retenção de 30 dias; dia corrente parcial; sem sequência de sessão.",
          monitoring:
            "Fatos atuais; refresh completo; fotografia consistente por varredura; períodos civis fechados ou dia atual parcial explícito; cobertura observada, sem inferência de renovação.",
        },
      },
      enabled_endpoints:
        principal.domain === "search_terms"
          ? ["meta", "ads/search-terms"]
          : principal.domain === "content"
            ? ["meta", "content/videos", "content/videos/{id}"]
            : principal.domain === "analytics"
              ? ["meta", "analytics/whatsapp-clicks"]
              : principal.domain === "monitoring"
                ? ["meta", "psychologists/monitoring", "psychologists/{psychologist_code}/summary"]
                : principal.domain === "feed"
                  ? ["meta", "feed/videos", "feed/psychologists", "feed/daily"]
                  : ["meta"],
    },
  };
}
