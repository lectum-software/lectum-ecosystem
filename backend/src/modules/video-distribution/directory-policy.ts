import { PROFESSIONALS_PER_BATCH } from "./batch-policy";
import type { ProfessionalResults } from "./result-policy";

export type DirectoryDistributionCandidate = {
  item: { user: { id: string }; video_url: string | null };
  ranking: { isVerified: boolean };
};

// Input already satisfies the directory's search filters. Never import candidates
// from the global queue, or use visitor watch history to remove catalog entries.
export function orderDirectoryDistribution<T extends DirectoryDistributionCandidate>(
  candidates: readonly T[],
  professionalIds: readonly string[],
  results: ReadonlyMap<string, ProfessionalResults>,
): T[] | null {
  const byId = new Map(candidates.map((candidate) => [candidate.item.user.id, candidate]));
  if (byId.size !== candidates.length) throw new Error("Duplicate directory candidate");
  const queue = [...new Set(professionalIds)].filter((id) => byId.has(id));
  const queuedIds = new Set(queue);
  const verified = candidates.filter((candidate) => candidate.ranking.isVerified);
  // Missing enrollment cannot silently push a new paying professional to the end.
  if (verified.some((candidate) => !queuedIds.has(candidate.item.user.id))) return null;
  const pending = queue.filter((id) => byId.get(id)!.ranking.isVerified);
  const ordered: T[] = [];
  while (pending.length) {
    const launchIndex = pending.findIndex((id) => results.get(id)?.hasInitialPriority !== false);
    if (launchIndex >= 0) ordered.push(byId.get(pending.splice(launchIndex, 1)[0])!);
    const ordinarySlots = PROFESSIONALS_PER_BATCH - (launchIndex >= 0 ? 1 : 0);
    for (const id of pending.splice(0, ordinarySlots)) ordered.push(byId.get(id)!);
  }
  return [...ordered, ...candidates.filter((candidate) => !candidate.ranking.isVerified)];
}
