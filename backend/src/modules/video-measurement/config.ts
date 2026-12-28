import { createHmac } from "node:crypto";
export function measurementEnabled(env = process.env) {
  return (
    env.MUSE_VIDEO_MEASUREMENT_ENABLED === "true" &&
    env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED === "true" &&
    env.VIDEO_DISTRIBUTION_RESULTS_ENABLED === "true" &&
    /^[a-f0-9]{64}$/.test(env.MUSE_VIDEO_MEASUREMENT_KEY ?? "")
  );
}
export function measurementRef(kind: "session" | "flow", id: string, at: Date, key: string) {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
  return createHmac("sha256", Buffer.from(key, "hex"))
    .update(JSON.stringify(["muse-video-v1", kind, day, id]))
    .digest("hex");
}
