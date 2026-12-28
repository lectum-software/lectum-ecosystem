import { finishDistributionPlayback } from "./distribution-playback-protection";

const finished = new Set<string>();
const listeners = new Set<(exposureId: string) => void>();

export function markDistributionObservationFinished(exposureId?: string) {
  if (!exposureId) return;
  // A replay can pass again even though its observation is already finalized.
  finishDistributionPlayback(exposureId);
  if (finished.has(exposureId)) return;
  finished.add(exposureId);
  if (finished.size > 1000) {
    const oldest = finished.values().next().value;
    if (oldest) finished.delete(oldest);
  }
  for (const listener of listeners) listener(exposureId);
}
export const distributionObservationFinished = (id: string) => finished.has(id);
export function clearDistributionObservations() {
  finished.clear();
}
export function subscribeDistributionObservations(listener: (exposureId: string) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
