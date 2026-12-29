import { z } from "zod";
import { MARKETING_CONSENT_POLICY } from "@/modules/marketing/consent-policy";

const values = z.array(z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)).max(100);
const schema = z
  .object({
    utm_source: values.optional(),
    utm_medium: values.optional(),
    utm_campaign: values.optional(),
    utm_content: values.optional(),
    utm_term: values.optional(),
  })
  .strict();
export function permittedCampaign(
  key: keyof z.infer<typeof schema>,
  value: string | null | undefined,
  env = process.env,
) {
  if (!value) return null;
  let catalog = MARKETING_CONSENT_POLICY.campaigns;
  if (env.MUSE_CAMPAIGN_CATALOG_JSON) {
    try {
      const parsed = schema.safeParse(JSON.parse(env.MUSE_CAMPAIGN_CATALOG_JSON));
      if (!parsed.success) return null;
      catalog = parsed.data;
    } catch {
      return null;
    }
  }
  return catalog[key]?.includes(value) ? value : null;
}
