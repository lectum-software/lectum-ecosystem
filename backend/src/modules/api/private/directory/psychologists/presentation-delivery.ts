import { randomUUID } from "node:crypto";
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
import { DistributionExposureTracking } from "@/modules/video-distribution/exposure-tracking-service";
import { DistributionPresentationCandidates } from "@/modules/video-distribution/presentation-candidates-repository";

const trackingId = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/);
export const presentationDeliveryRequestSchema = z
  .object({
    professionalId: z.string().min(1).max(128),
    surface: z.enum(["directory", "profile"]),
    visitor_id: trackingId,
    session_id: trackingId,
    measurement_allowed: z.boolean(),
  })
  .strict();

export function presentationDeliveryRoutes(db: PrismaClient = prisma, activationId = "global-v1") {
  const routes = Router();
  const catalog = new DistributionPresentationCandidates(db);
  const tracking = new DistributionExposureTracking(db, activationId);
  routes.post(
    "",
    (_req, res, next) => {
      res.setHeader("Cache-Control", "no-store");
      if (
        process.env.VIDEO_DISTRIBUTION_DIRECTORY_ENABLED !== "true" ||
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
      const parsed = presentationDeliveryRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ status: "unavailable" });
        return;
      }
      try {
        const data = parsed.data;
        const userId = req.auth?.id ?? null;
        if (!(await allowsInternalMeasurement(data.measurement_allowed, userId))) {
          res.json({ status: "unavailable" });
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
          res.json({ status: "unavailable" });
          return;
        }
        const candidate = await catalog.lookup(data.professionalId);
        if (!candidate) {
          res.json({ status: "unavailable" });
          return;
        }
        // The browser selects a public resource, not its media identity or exposure ID.
        const issued = await tracking.issue(
          { userId, visitorKey: data.visitor_id, measurementAllowed: true },
          {
            ...candidate,
            id: randomUUID(),
            issuedAt: new Date(),
            surface: data.surface,
            expectedMediaUrl: candidate.mediaUrl,
          },
        );
        res.json(
          issued
            ? {
                status: "ready",
                exposureId: issued.exposureId,
                professionalId: candidate.professionalId,
                profileId: candidate.profileId,
                mediaUrl: candidate.mediaUrl,
              }
            : { status: "unavailable" },
        );
      } catch {
        res.status(503).json({ status: "unavailable" });
      }
    },
  );
  return routes;
}
