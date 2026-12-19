import "next/dist/server/node-environment.js";
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PHASE_PRODUCTION_BUILD } from "next/constants.js";
import configModule from "next/dist/server/config.js";
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server.js";

const config = await configModule.default(
  PHASE_PRODUCTION_BUILD,
  fileURLToPath(new URL("../", import.meta.url)),
);

test("Instagram bio short link uses a temporary 307 with the requested campaign", async () => {
  const response = await unstable_getResponseFromNextConfig({
    url: "https://www.lectum.com.br/psicologos-em-video",
    nextConfig: config,
  });
  assert.equal(response.status, 307);
  assert.equal(
    response.headers.get("location"),
    "https://www.lectum.com.br/?utm_source=instagram&utm_medium=organic_social&utm_campaign=bio_profile",
  );
});

test("unrelated routes are not captured by the Instagram redirect", async () => {
  const response = await unstable_getResponseFromNextConfig({
    url: "https://www.lectum.com.br/psicologos-em-video/outro",
    nextConfig: config,
  });
  assert.notEqual(
    response.headers.get("location"),
    "https://www.lectum.com.br/?utm_source=instagram&utm_medium=organic_social&utm_campaign=bio_profile",
  );
});
