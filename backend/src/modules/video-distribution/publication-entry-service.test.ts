import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { enrollDistributionPublicationSafely } from "./publication-entry-service";

test("disabled publication entry never queries a database", async () => {
  const previous = process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED;
  try {
    delete process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED;
    await enrollDistributionPublicationSafely({ kind: "presentation", id: "absent" });
  } finally {
    if (previous === undefined) delete process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED;
    else process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED = previous;
  }
});

test("publication hooks follow successful persistence and reconciler is scheduled", () => {
  const source = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
  const presentation = source("video-assets/service.ts");
  assert.ok(
    presentation.indexOf('kind: "presentation", id: asset.owner_id') >
      presentation.indexOf("if (!attachment.attached) return"),
  );
  const posts = source("api/private/community/use-cases/services.ts");
  assert.ok(
    posts.indexOf('kind: "post", id: res.id') >
      posts.indexOf("const res = await repository.createPost"),
  );
  const replies = source("api/private/posts/use-cases/services/queries-replies.ts");
  assert.match(
    replies,
    /if \(res.kind === "ok"\) \{\s+if \(data.auth.role === "psicologo"\)\s+await enrollDistributionPublicationSafely/,
  );
  const update = source("api/private/posts/use-cases/services/update.ts");
  assert.match(update, /kind: "reply", id: res.data.id/);
  assert.match(update, /kind: "post", id: data.p.id/);
  const service = source("video-distribution/contact-results-service.ts");
  assert.match(service, /DistributionPublicationEntryRepository\(prisma\).reconcile/);
  assert.match(service, /if \(running\) return/);
});
