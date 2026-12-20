import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { getLimiter } from "@/external/limiter";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import {
  allowsInternalMeasurement,
  guardMeasurementIdentity,
} from "@/modules/marketing/internal-measurement";
import {
  DistributionVideoActions,
  videoActionSchema,
} from "@/modules/video-distribution/video-action-service";

const trackingId = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/);
export const videoActionRequestSchema = videoActionSchema
  .extend({
    visitor_id: trackingId,
    session_id: trackingId,
    measurement_allowed: z.boolean(),
  })
  .strict();

export function distributionVideoActionRoutes(db: PrismaClient, activationId: string) {
  const routes = Router();
  const actions = new DistributionVideoActions(db, activationId);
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
    getLimiter({ window: 1, max: 60 }),
    optionalAuth,
    guardMeasurementIdentity,
    async (req, res) => {
      const parsed = videoActionRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ accepted: false });
        return;
      }
      try {
        const data = parsed.data;
        const userId = req.auth?.id;
        if (!userId || !(await allowsInternalMeasurement(data.measurement_allowed, userId))) {
          res.json({ accepted: false });
          return;
        }
        const session = await db.visitor_session.findFirst({
          where: {
            visitor_id: data.visitor_id,
            session_id: data.session_id,
            deleted: false,
            OR: [{ user_id: null }, { user_id: userId }],
          },
          select: { id: true },
        });
        if (!session) {
          res.json({ accepted: false });
          return;
        }
        const accepted = await actions.record(
          { userId, visitorKey: data.visitor_id, measurementAllowed: true },
          { exposureId: data.exposureId, action: data.action },
        );
        res.json({ accepted });
      } catch {
        res.status(503).json({ accepted: false });
      }
    },
  );
  return routes;
}
