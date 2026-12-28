import prisma from "@/infra/database/prisma";
import { DistributionContactResults } from "./contact-results-repository";
import { DistributionPublicationEntryRepository } from "./publication-entry-repository";

export async function recordDistributionContactSafely(contactId: string) {
  if (process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED !== "true") return;
  try {
    await new DistributionContactResults(prisma).record(contactId);
  } catch {
    // The persisted confirmed contact remains pending for the reconciler.
    console.error("[VIDEO_DISTRIBUTION] Resultado pendente de conciliacao.");
  }
}

let timer: ReturnType<typeof setInterval> | null = null;
let running: Promise<unknown> | null = null;
let entryCursor: string | null = null;
export function startDistributionResults() {
  if (timer || process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED !== "true") return;
  const tick = () => {
    if (running) return;
    running = new DistributionContactResults(prisma)
      .reconcile()
      .then(async () => {
        entryCursor = await new DistributionPublicationEntryRepository(prisma).reconcile(
          entryCursor,
        );
      })
      .catch(() => console.error("[VIDEO_DISTRIBUTION] Conciliacao adiada."))
      .finally(() => {
        running = null;
      });
  };
  tick();
  timer = setInterval(tick, 60_000);
  timer.unref();
}
export async function stopDistributionResults() {
  if (timer) clearInterval(timer);
  timer = null;
  await running;
  entryCursor = null;
}
