import { readFileSync, statSync } from "node:fs";
import { z } from "zod";

const slug = z.string().regex(/^[a-z0-9_]{3,80}$/);
const configSchema = z
  .object({
    version: slug,
    pairs: z
      .array(z.object({ source: slug, medium: slug }).strict())
      .min(1)
      .max(30),
    reviewed_campaigns: z.array(slug).max(500),
    approved_terms: z.array(slug).max(100),
  })
  .strict();
export const confirmedCampaignCatalog: z.infer<typeof configSchema> = {
  version: "muse_campaigns_v2",
  pairs: [
    { source: "google", medium: "cpc" },
    { source: "meta", medium: "paid_social" },
    { source: "instagram", medium: "organic_social" },
  ],
  reviewed_campaigns: ["teste_psicologos_video_sp", "bio_profile", "psicologos_br_pesquisa"],
  approved_terms: [],
};
type Input = Partial<
  Record<"utm_source" | "utm_medium" | "utm_campaign" | "utm_content" | "utm_term", string | null>
>;
export function campaignAttribution(input: Input | null | undefined, env = process.env) {
  let config = confirmedCampaignCatalog;
  let configError = false;
  if (env.MUSE_CAMPAIGN_CATALOG_FILE || env.MUSE_CAMPAIGN_CATALOG_JSON) {
    try {
      const path = env.MUSE_CAMPAIGN_CATALOG_FILE;
      if (path && statSync(path).size > 65536) throw new Error("catalog_size");
      const raw = path ? readFileSync(path, "utf8") : env.MUSE_CAMPAIGN_CATALOG_JSON!;
      if (raw.length > 65536) throw new Error("catalog_size");
      config = configSchema.parse(JSON.parse(raw));
    } catch {
      configError = true;
    }
  }
  const normalize = (v: string | null | undefined) =>
    v?.trim().toLowerCase().replace(/\s+/g, "_") ?? null;
  const source = normalize(input?.utm_source),
    medium = normalize(input?.utm_medium);
  const knownSource = config.pairs.some((p) => p.source === source);
  const knownMedium = config.pairs.some((p) => p.medium === medium);
  const pair = config.pairs.some((p) => p.source === source && p.medium === medium);
  const values: Record<keyof Input, string | null> = {
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    utm_content: null,
    utm_term: null,
  };
  const reasons: Record<string, string> = {};
  for (const key of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
  ] as const) {
    const raw = input?.[key],
      value = normalize(raw);
    let reason = !value
      ? "not_observed"
      : configError
        ? "catalog_invalid"
        : !slug.safeParse(value).success
          ? "invalid_format"
          : "accepted";
    if (reason === "accepted") {
      if (key === "utm_source" && !knownSource) reason = "unapproved_source";
      if (key === "utm_medium" && !knownMedium) reason = "unapproved_medium";
      if ((key === "utm_campaign" || key === "utm_content") && !pair)
        reason = "unapproved_source_medium_pair";
      if (key === "utm_term") reason = "term_not_approved";
    }
    values[key] = reason === "accepted" ? value : null;
    reasons[key] = reason;
  }
  return {
    ...values,
    field_status: reasons,
    catalog_version: configError ? null : config.version,
    source_medium_status: configError
      ? "catalog_invalid"
      : pair
        ? "approved"
        : "unapproved_or_missing",
    campaign_review: values.utm_campaign
      ? config.reviewed_campaigns.includes(values.utm_campaign)
        ? "reviewed"
        : "pending_review"
      : "unavailable",
  };
}
