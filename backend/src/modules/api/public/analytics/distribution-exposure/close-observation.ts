import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { getLimiter } from "@/external/limiter";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import {
  allowsInternalMeasurement,
  guardMeasurementIdentity,
} from "@/modules/marketing/internal-measurement";
import { DistributionFeedStateRepository } from "@/modules/video-distribution/feed-state-repository";

const trackingId = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/);
export const closeObservationRequestSchema = z
  .object({
    visitor_id: trackingId,
    session_id: trackingId,
    measurement_allowed: z.boolean(),
    stateId: z.string().uuid(),
    exposureId: z.string().uuid(),
    revision: z.number().int().min(0).max(2_147_483_646),
  })
  .strict();

export function distributionCloseObservationRoutes(db: PrismaClient, activationId: string) {
  const routes = Router();
  const states = new DistributionFeedStateRepository(db, activationId);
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
      const parsed = closeObservationRequestSchema.safeParse(req.body);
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
        const result = await states.closeObservation(
          { userId, visitorKey: data.visitor_id, measurementAllowed: true },
          data.stateId,
          data.revision,
          data.exposureId,
        );
        if (result.status === "accepted") res.json({ accepted: true, revision: result.revision });
        else res.status(result.status === "conflict" ? 409 : 200).json({ accepted: false });
      } catch {
        res.status(503).json({ accepted: false });
      }
    },
  );
  return routes;
}
