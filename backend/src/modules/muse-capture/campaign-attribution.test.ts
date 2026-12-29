import assert from "node:assert/strict";
import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { campaignAttribution, confirmedCampaignCatalog } from "./campaign-attribution";

test("confirmed campaigns survive independently; unknown field cannot erase good attribution", () => {
  const meta = campaignAttribution(
    {
      utm_source: " META ",
      utm_medium: "paid social",
      utm_campaign: "teste_psicologos_video_sp",
      utm_content: "modelo1_conheca_video",
      utm_term: "sensitive query",
    },
    {},
  );
  assert.equal(meta.utm_campaign, "teste_psicologos_video_sp");
  assert.equal(meta.utm_source, "meta");
  assert.equal(meta.utm_term, null);
  assert.equal(meta.field_status.utm_term, "term_not_approved");
  assert.equal(meta.campaign_review, "reviewed");
  const bio = campaignAttribution(
    { utm_source: "instagram", utm_medium: "organic_social", utm_campaign: "bio_profile" },
    {},
  );
  assert.equal(bio.utm_campaign, "bio_profile");
  const future = campaignAttribution(
    {
      utm_source: "meta",
      utm_medium: "paid_social",
      utm_campaign: "future_campaign",
      utm_content: "private@example.invalid",
    },
    {},
  );
  assert.equal(future.utm_campaign, "future_campaign");
  assert.equal(future.campaign_review, "pending_review");
  assert.equal(future.utm_content, null);
  assert.equal(future.field_status.utm_content, "invalid_format");
  const google = campaignAttribution(
    { utm_source: "google", utm_medium: "cpc", utm_campaign: "psicologos_br_pesquisa" },
    {},
  );
  assert.equal(google.utm_source, "google");
  assert.equal(google.source_medium_status, "approved");
  assert.equal(campaignAttribution({}, {}).utm_campaign, null);
});

test("mounted catalog reloads without deployment and fails explicitly on invalid configuration", () => {
  const dir = mkdtempSync(join(tmpdir(), "muse-catalog-test-"));
  const path = join(dir, "catalog.json");
  const input = { utm_source: "meta", utm_medium: "paid_social", utm_campaign: "future_campaign" };
  try {
    writeFileSync(path, JSON.stringify(confirmedCampaignCatalog));
    assert.equal(
      campaignAttribution(input, { MUSE_CAMPAIGN_CATALOG_FILE: path }).campaign_review,
      "pending_review",
    );
    writeFileSync(
      path,
      JSON.stringify({
        ...confirmedCampaignCatalog,
        version: "test_catalog_v2",
        reviewed_campaigns: ["future_campaign"],
      }),
    );
    const revised = campaignAttribution(input, { MUSE_CAMPAIGN_CATALOG_FILE: path });
    assert.equal(revised.campaign_review, "reviewed");
    assert.equal(revised.catalog_version, "test_catalog_v2");
    writeFileSync(path, "invalid");
    const invalid = campaignAttribution(input, { MUSE_CAMPAIGN_CATALOG_FILE: path });
    assert.equal(invalid.utm_campaign, null);
    assert.equal(invalid.field_status.utm_campaign, "catalog_invalid");
    assert.equal(
      campaignAttribution(input, {
        MUSE_CAMPAIGN_CATALOG_JSON: JSON.stringify(confirmedCampaignCatalog),
      }).utm_campaign,
      "future_campaign",
    );
  } finally {
    unlinkSync(path);
    rmdirSync(dir);
  }
});

test("search term blocked even when an older catalog explicitly approves it", () => {
  const value = campaignAttribution(
    {
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: "psicologos_br_pesquisa",
      utm_term: "terapia_online",
    },
    {
      MUSE_CAMPAIGN_CATALOG_JSON: JSON.stringify({
        version: "approved_test",
        pairs: [{ source: "google", medium: "cpc" }],
        reviewed_campaigns: ["psicologos_br_pesquisa"],
        approved_terms: ["terapia_online"],
      }),
    },
  );
  assert.equal(value.utm_term, null);
  assert.equal(value.utm_campaign, "psicologos_br_pesquisa");
});
