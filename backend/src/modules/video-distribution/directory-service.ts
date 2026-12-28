import prisma from "@/infra/database/prisma";
import type { DirectoryDistributionCandidate } from "./directory-policy";
import { DistributionDirectoryRepository } from "./directory-repository";

export async function rankDirectoryDistributionSafely<T extends DirectoryDistributionCandidate>(
  candidates: readonly T[],
): Promise<T[] | null> {
  if (
    process.env.VIDEO_DISTRIBUTION_DIRECTORY_ENABLED !== "true" ||
    process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED !== "true"
  )
    return null;
  try {
    return await new DistributionDirectoryRepository(prisma).rank(candidates);
  } catch {
    console.error("[VIDEO_DISTRIBUTION] Ordenacao do diretorio indisponivel.");
    return null;
  }
}
