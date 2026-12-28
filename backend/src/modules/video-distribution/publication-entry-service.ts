import prisma from "@/infra/database/prisma";
import {
  type DistributionPublication,
  DistributionPublicationEntryRepository,
} from "./publication-entry-repository";

export async function enrollDistributionPublicationSafely(publication: DistributionPublication) {
  if (process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED !== "true") return;
  try {
    await new DistributionPublicationEntryRepository(prisma).enroll(publication);
  } catch {
    // Publication already exists and the periodic scan will retry it.
    console.error("[VIDEO_DISTRIBUTION] Ingresso pendente de conciliacao.");
  }
}
