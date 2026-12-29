import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { getLimiter } from "@/external/limiter";
import prisma from "@/infra/database/prisma";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import {
  allowsInternalMeasurement,
  guardMeasurementIdentity,
} from "@/modules/marketing/internal-measurement";
import {
  DistributionExposureTracking,
  exposureHeartbeatSchema,
} from "@/modules/video-distribution/exposure-tracking-service";
import { distributionCloseObservationRoutes } from "./close-observation";
import { distributionFinishObservationRoutes } from "./finish-observation";
import { videoMeasurementRoutes } from "./measurement";
import { distributionProfileEntryRoutes } from "./profile-entry";
import { distributionResetLearningRoutes } from "./reset-learning";
import { distributionVideoActionRoutes } from "./video-action";

const trackingId = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/);
export const distributionExposureRequestSchema = exposureHeartbeatSchema
  .extend({
    visitor_id: trackingId,
    session_id: trackingId,
    measurement_allowed: z.boolean(),
  })
  .strict();

export function distributionExposureRoutes(db: PrismaClient = prisma, activationId = "global-v1") {
  const routes = Router();
  routes.use("/measurement", videoMeasurementRoutes(db, activationId));
  routes.use("/reset-learning", distributionResetLearningRoutes(db));
  routes.use("/profile-entry", distributionProfileEntryRoutes(db, activationId));
  routes.use("/action", distributionVideoActionRoutes(db, activationId));
  routes.use("/close", distributionCloseObservationRoutes(db, activationId));
  routes.use("/finish", distributionFinishObservationRoutes(db, activationId));
  const tracking = new DistributionExposureTracking(db, activationId);
  routes.post(
    "",
    (_req, res, next) => {
      res.setHeader("Cache-Control", "no-store");
      if (
        process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED !== "true" ||
        process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED !== "true"
      ) {
        res.sendStatus(204);
        return;
      }
      next();
    },
    getLimiter({ window: 1, max: 240 }),
    optionalAuth,
    guardMeasurementIdentity,
    async (req, res) => {
      const parsed = distributionExposureRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ accepted: false });
        return;
      }
      try {
        const data = parsed.data;
        const userId = req.auth?.id ?? null;
        if (!(await allowsInternalMeasurement(data.measurement_allowed, userId))) {
          res.json({ accepted: false });
          return;
        }
        // Do not create or claim a visitor identity while admitting a playback snapshot.
        const session = await db.visitor_session.findFirst({
          where: {
            visitor_id: data.visitor_id,
            session_id: data.session_id,
            deleted: false,
            ...(userId ? { OR: [{ user_id: null }, { user_id: userId }] } : { user_id: null }),
          },
          select: { id: true },
        });
        if (!session) {
          res.json({ accepted: false });
          return;
        }
        const status = await tracking.heartbeat(
          { userId, visitorKey: data.visitor_id, measurementAllowed: true },
          {
            exposureId: data.exposureId,
            intervals: data.intervals,
          },
        );
        res.status(status === "invalid" ? 400 : 200).json({
          accepted: status === "updated" || status === "unchanged" || status === "created",
          retentionSupported: true,
        });
      } catch {
        // Never expose database details, visitor identity or topic through analytics failures.
        res.status(503).json({ accepted: false });
      }
    },
  );
  return routes;
}

export default distributionExposureRoutes();
