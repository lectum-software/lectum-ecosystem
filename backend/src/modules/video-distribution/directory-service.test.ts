import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";
import { rankDirectoryDistributionSafely } from "./directory-service";

test("directory opt-in also requires result accounting", async () => {
  const oldDirectory = process.env.VIDEO_DISTRIBUTION_DIRECTORY_ENABLED;
  const oldResults = process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED;
  try {
    for (const [directory, results] of [
      ["false", "false"],
      ["false", "true"],
      ["true", "false"],
    ]) {
      process.env.VIDEO_DISTRIBUTION_DIRECTORY_ENABLED = directory;
      process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED = results;
      assert.equal(await rankDirectoryDistributionSafely([]), null);
    }
  } finally {
    if (oldDirectory === undefined) delete process.env.VIDEO_DISTRIBUTION_DIRECTORY_ENABLED;
    else process.env.VIDEO_DISTRIBUTION_DIRECTORY_ENABLED = oldDirectory;
    if (oldResults === undefined) delete process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED;
    else process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED = oldResults;
  }
});

test("directory endpoint ranks the full filtered candidates before slicing and adjusts count", async () => {
  const source = await readFile(
    resolve(__dirname, "../api/private/directory/psychologists/repositories/IndexRepository.ts"),
    "utf8",
  );
  const selection = source.indexOf("where: whereConditions");
  const ranking = source.indexOf("await rankDirectoryDistributionSafely(legacyRanking)");
  const slicing = source.indexOf(".slice(pagination.skip, pagination.skip + pagination.limit)");
  assert.ok(selection >= 0 && ranking > selection && slicing > ranking);
  assert.match(
    source,
    /const resultCount = distributionRanking \? distributionRanking.length : count/,
  );
  assert.match(source, /pages: Math.ceil\(resultCount \/ pagination.limit\)/);
  assert.match(source, /count: resultCount/);
});
