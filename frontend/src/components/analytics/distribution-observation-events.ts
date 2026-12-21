const finished = new Set<string>();
const listeners = new Set<() => void>();

export function markDistributionObservationFinished(exposureId?: string) {
  if (!exposureId || finished.has(exposureId)) return;
  finished.add(exposureId);
  if (finished.size > 1000) {
    const oldest = finished.values().next().value;
    if (oldest) finished.delete(oldest);
  }
  for (const listener of listeners) listener();
}
export const distributionObservationFinished = (id: string) => finished.has(id);
export function clearDistributionObservations() {
  finished.clear();
}
export function subscribeDistributionObservations(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
