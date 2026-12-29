import assert from "node:assert/strict";
import { test } from "node:test";
import { permittedCampaign } from "./campaigns";

test("Muse only releases campaign values explicitly approved in the catalog", () => {
  const env = {
    MUSE_CAMPAIGN_CATALOG_JSON: JSON.stringify({
      utm_source: ["google"],
      utm_campaign: ["campaign_approved"],
    }),
  };
  assert.equal(permittedCampaign("utm_source", "google", env), "google");
  assert.equal(permittedCampaign("utm_term", "private-name", env), null);
  assert.equal(
    permittedCampaign("utm_source", "google", { MUSE_CAMPAIGN_CATALOG_JSON: "bad" }),
    null,
  );
  assert.equal(permittedCampaign("utm_source", "google", {}), null);
});
