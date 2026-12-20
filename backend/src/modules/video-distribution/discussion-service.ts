import prisma from "@/infra/database/prisma";
import { DistributionContactResults } from "./contact-results-repository";

export async function discussionProfessionalOrder(ids: readonly string[]): Promise<string[]> {
  if (
    process.env.VIDEO_DISTRIBUTION_POST_ENABLED !== "true" ||
    process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED !== "true"
  )
    return [];
  try {
    const queue = await new DistributionContactResults(prisma).queue(new Set(ids));
    return queue?.professionalIds ?? [];
  } catch {
    console.error("[VIDEO_DISTRIBUTION] Ordem da discussao indisponivel.");
    return [];
  }
}
