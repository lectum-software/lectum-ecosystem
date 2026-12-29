import { createHash } from "node:crypto";
import type { PrismaClient } from "@/external/generated/prisma/client";
import type { deriveMeasurement } from "./policy";
import { type DeliveryEvidence, summarizeVideoEvidence } from "./summary";

// Internal acceptance reader, not a Muse endpoint. Bounded, read-only, no actors or raw identities.
export async function measurementReport(db: PrismaClient, from: Date, to: Date) {
  if (
    !Number.isFinite(from.getTime()) ||
    !Number.isFinite(to.getTime()) ||
    to <= from ||
    to.getTime() - from.getTime() > 7 * 86400000
  )
    throw new Error("Invalid period");
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
      const deliveries = await tx.muse_video_delivery.findMany({
        where: {
          delivered_at: { gte: from, lt: to },
          expires_at: { gt: new Date() },
          exposure: { professional: { role: "psicologo", deleted: false } },
        },
        take: 1001,
        orderBy: { exposure_id: "asc" },
        select: {
          exposure_id: true,
          video_asset_id: true,
          video_key: true,
          professional_id: true,
          measurements: { select: { metrics: true } },
          exposure: {
            select: {
              profile_entries: { select: { id: true } },
              video_actions: { select: { action: true } },
              attributed_contacts: {
                where: { deleted: false, channel: "whatsapp" },
                select: { id: true },
              },
            },
          },
        },
      });
      if (deliveries.length > 1000) throw new Error("Acceptance window exceeds bounded reader");
      const rows: DeliveryEvidence[] = deliveries.map((d) => ({
        delivery: d.exposure_id,
        video: d.video_asset_id ?? createHash("sha256").update(d.video_key).digest("hex"),
        professional: d.professional_id,
        observations: d.measurements.map((m) => ({
          metrics: m.metrics as ReturnType<typeof deriveMeasurement>,
        })),
        results: {
          profile: d.exposure.profile_entries.length,
          useful: d.exposure.video_actions.filter((a) => a.action === "useful").length,
          save: d.exposure.video_actions.filter((a) => a.action === "save").length,
          whatsapp: d.exposure.attributed_contacts.length,
        },
      }));
      return summarizeVideoEvidence(rows);
    },
    { isolationLevel: "RepeatableRead", timeout: 10000 },
  );
}
