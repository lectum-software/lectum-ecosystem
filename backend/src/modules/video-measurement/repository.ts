import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "@/external/generated/prisma/client";
import { measurementEnabled, measurementRef } from "./config";
import {
  deriveMeasurement,
  type MeasurementSnapshot,
  monotonicSnapshot,
  snapshotSchema,
} from "./policy";

export class VideoMeasurementRepository {
  constructor(
    private readonly db: PrismaClient,
    private readonly now = () => new Date(),
  ) {}
  async record(body: unknown, sessionId: string) {
    if (!measurementEnabled()) return "disabled";
    const parsed = snapshotSchema.safeParse(body);
    if (!parsed.success) return "invalid";
    const s = parsed.data;
    const now = this.now();
    return this.db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET LOCAL statement_timeout = '3s'`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(502, hashtext(${s.exposure_id}))`;
        const delivery = await tx.muse_video_delivery.findUnique({
          where: { exposure_id: s.exposure_id },
          include: { exposure: { select: { duration_ms: true, issued_at: true } } },
        });
        // The independent ledger writer may still be pending; permit bounded client retry.
        if (!delivery) return "pending";
        if (delivery.expires_at <= now) return "expired";
        if (s.elapsed_ms > now.getTime() - delivery.exposure.issued_at.getTime() + 2000)
          return "invalid";
        const old = await tx.muse_video_measurement.findUnique({ where: { id: s.observation_id } });
        if (
          !old &&
          (await tx.muse_video_measurement.count({ where: { exposure_id: s.exposure_id } })) >= 500
        )
          return "invalid";
        const sessionRef = measurementRef(
          "session",
          sessionId,
          old?.first_received_at ?? now,
          process.env.MUSE_VIDEO_MEASUREMENT_KEY!,
        );
        const hash = createHash("sha256").update(JSON.stringify(s)).digest("hex");
        if (old) {
          if (old.exposure_id !== s.exposure_id || old.session_ref !== sessionRef)
            return "conflict";
          if (old.revision === s.revision)
            return old.payload_hash === hash ? "accepted" : "conflict";
          if (s.revision < old.revision) return "stale";
          if (!monotonicSnapshot(old.snapshot as MeasurementSnapshot, s)) return "conflict";
          const previous = old.snapshot as MeasurementSnapshot;
          if (s.elapsed_ms - previous.elapsed_ms > now.getTime() - old.received_at.getTime() + 2000)
            return "invalid";
        }
        let metrics: ReturnType<typeof deriveMeasurement>;
        try {
          metrics = deriveMeasurement(s, delivery.exposure.duration_ms);
        } catch {
          return "invalid";
        }
        const data = {
          exposure_id: s.exposure_id,
          session_ref: sessionRef,
          revision: s.revision,
          payload_hash: hash,
          snapshot: s as Prisma.InputJsonValue,
          metrics: metrics as Prisma.InputJsonValue,
          received_at: now,
        };
        if (old) await tx.muse_video_measurement.update({ where: { id: s.observation_id }, data });
        else
          await tx.muse_video_measurement.create({
            data: { ...data, id: s.observation_id, first_received_at: now },
          });
        return "accepted";
      },
      { maxWait: 1000, timeout: 5000 },
    );
  }
}
