import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { getLimiter } from "@/external/limiter";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import {
  allowsInternalMeasurement,
  guardMeasurementIdentity,
} from "@/modules/marketing/internal-measurement";
import { DistributionExposureTracking } from "@/modules/video-distribution/exposure-tracking-service";
import { measurementEnabled } from "@/modules/video-measurement/config";
import { recordMuseSignal } from "@/modules/video-measurement/operational-signals";
import { snapshotSchema } from "@/modules/video-measurement/policy";
import { VideoMeasurementRepository } from "@/modules/video-measurement/repository";

const id = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/);
const requestSchema = z
  .object({
    visitor_id: id,
    session_id: id,
    measurement_allowed: z.literal(true),
    snapshot: snapshotSchema,
  })
  .strict();
export function videoMeasurementRoutes(db: PrismaClient, activationId: string) {
  const routes = Router();
  const tracking = new DistributionExposureTracking(db, activationId);
  const repository = new VideoMeasurementRepository(db);
  routes.post(
    "",
    (_req, res, next) => {
      res.setHeader("Cache-Control", "no-store");
      if (!measurementEnabled()) {
        res.sendStatus(204);
        return;
      }
      next();
    },
    getLimiter({ window: 1, max: 120 }),
    optionalAuth,
    guardMeasurementIdentity,
    async (req, res) => {
      const parsed = requestSchema.safeParse(req.body);
      if (!parsed.success) {
        recordMuseSignal("measurement_rejected");
        res.status(400).json({ accepted: false });
        return;
      }
      try {
        const { snapshot, visitor_id, session_id, measurement_allowed } = parsed.data;
        const userId = req.auth?.id ?? null;
        if (!(await allowsInternalMeasurement(measurement_allowed, userId))) {
          res.json({ accepted: false });
          return;
        }
        const session = await db.visitor_session.findFirst({
          where: {
            visitor_id,
            session_id,
            deleted: false,
            ...(userId ? { OR: [{ user_id: null }, { user_id: userId }] } : { user_id: null }),
          },
          select: { id: true },
        });
        if (
          !session ||
          !(await tracking.currentExposure(
            {
              userId,
              visitorKey: visitor_id,
              measurementAllowed: true,
            },
            snapshot.exposure_id,
          ))
        ) {
          res.json({ accepted: false });
          return;
        }
        const status = await repository.record(snapshot, session.id);
        if (!["accepted", "stale", "disabled"].includes(status))
          recordMuseSignal("measurement_rejected");
        res
          .status(
            status === "pending"
              ? 503
              : status === "invalid"
                ? 400
                : status === "conflict"
                  ? 409
                  : status === "expired"
                    ? 410
                    : 200,
          )
          .json({ accepted: status === "accepted" || status === "stale" });
      } catch {
        recordMuseSignal("measurement_failed");
        res.status(503).json({ accepted: false });
      }
    },
  );
  return routes;
}
