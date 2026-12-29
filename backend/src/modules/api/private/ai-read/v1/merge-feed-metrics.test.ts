import assert from "node:assert/strict";
import { test } from "node:test";
import { deriveMeasurement } from "@/modules/video-measurement/policy";
import { projectFeedMetrics } from "./use-cases/feed-metrics";
import { mergeFeedMetrics } from "./use-cases/merge-feed-metrics";

test("chunked sufficient statistics equal one projection including missing denominators", () => {
  const rows = Array.from({ length: 12000 }, (_, i) => ({
    delivery: String(i),
    video: "v",
    professional: "p",
    observations:
      i % 3
        ? []
        : [
            {
              metrics: deriveMeasurement(
                {
                  observation_id: "test",
                  exposure_id: "test",
                  revision: 1,
                  elapsed_ms: 6000,
                  visible_ms: 6000,
                  longest_visible_ms: 6000,
                  intervals: [],
                  events: [],
                  closure: "scroll_pass",
                  partial: false,
                },
                10000,
              ),
            },
          ],
    results: { profile: i % 5, save: 0, useful: 0, whatsapp: i % 7 },
  }));
  let total = projectFeedMetrics([]);
  for (let i = 0; i < rows.length; i += 250)
    total = mergeFeedMetrics(total, projectFeedMetrics(rows.slice(i, i + 250)));
  assert.deepEqual(total, projectFeedMetrics(rows));
});
