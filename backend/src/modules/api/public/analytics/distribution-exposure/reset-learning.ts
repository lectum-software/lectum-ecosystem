import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { getLimiter } from "@/external/limiter";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import { hasUserCredentials } from "@/modules/marketing/internal-measurement";
import { DistributionLearningReset } from "@/modules/video-distribution/learning-reset-repository";

const trackingId = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/);
export const resetLearningRequestSchema = z.union([
  z.object({}).strict(),
  z.object({ visitor_id: trackingId, session_id: trackingId }).strict(),
]);

export function distributionResetLearningRoutes(db: PrismaClient) {
  const routes = Router();
  const learning = new DistributionLearningReset(db);
  routes.post(
    "",
    (_req, res, next) => {
      res.setHeader("Cache-Control", "private, no-store");
      next();
    },
    getLimiter({ window: 1, max: 10 }),
    optionalAuth,
    async (req, res) => {
      if (!req.auth?.id && hasUserCredentials(req)) {
        res.status(401).json({ accepted: false });
        return;
      }
      const parsed = resetLearningRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ accepted: false });
        return;
      }
      const data = parsed.data;
      const owner = req.auth?.id
        ? { userId: req.auth.id }
        : "visitor_id" in data
          ? { visitorId: data.visitor_id, sessionId: data.session_id }
          : null;
      if (!owner) {
        res.status(401).json({ accepted: false });
        return;
      }
      try {
        // Clearing learning does not collect events or require renewed consent.
        const accepted = await learning.reset(owner);
        res.status(accepted ? 200 : 403).json({ accepted });
      } catch {
        res.status(503).json({ accepted: false });
      }
    },
  );
  return routes;
}
