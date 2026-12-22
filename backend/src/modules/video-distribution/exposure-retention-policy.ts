export const EXPOSURE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

// Expiry closes measurement, not video availability or lifetime contact deduplication.
export function isExposureWritable(issuedAt: Date, now: Date) {
  const age = now.getTime() - issuedAt.getTime();
  return Number.isSafeInteger(age) && age >= 0 && age < EXPOSURE_RETENTION_MS;
}
