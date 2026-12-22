import prisma from "@/infra/database/prisma";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import {
  DistributionPerformanceRetention,
  performanceRetentionEnabled,
} from "./performance-retention-service";

let timer: ReturnType<typeof setInterval> | null = null;
let running: Promise<unknown> | null = null;

export function startPerformanceRetention() {
  if (timer || !performanceRetentionEnabled()) return;
  const tick = () => {
    if (running || !performanceRetentionEnabled()) return;
    running = new DistributionPerformanceRetention(prisma)
      .runOne()
      .then(async (result) => {
        if (result.status === "blocked")
          console.warn("[VIDEO_DISTRIBUTION] Consolidacao adiada.", { reason: result.reason });
        else if (result.status === "finalized")
          console.info("[VIDEO_DISTRIBUTION] Dia consolidado.", { day: result.day.toISOString() });
        if (performanceRetentionEnabled())
          await new DistributionFeedStateRepository(prisma).clearExpired();
      })
      .catch(() =>
        console.error("[VIDEO_DISTRIBUTION] Consolidacao sem confirmacao; estado sera revalidado."),
      )
      .finally(() => {
        running = null;
      });
  };
  tick();
  timer = setInterval(tick, 10 * 60_000);
  timer.unref();
}

export async function stopPerformanceRetention() {
  if (timer) clearInterval(timer);
  timer = null;
  await running;
}
