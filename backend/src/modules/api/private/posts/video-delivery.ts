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
import { DistributionFeedCandidatesRepository } from "@/modules/video-distribution/feed-candidates-repository";
import { deliveryIdentitySchema } from "../community/validator/feed-delivery";

const resourceId = z.string().min(1).max(128);
export const postVideoDeliverySchema = deliveryIdentitySchema
  .extend({
    postId: resourceId,
    replyId: resourceId.nullable(),
    mediaId: resourceId.nullable(),
  })
  .strict()
  .refine((data) => !data.replyId || !data.mediaId);

export function postVideoDeliveryRoutes(db: PrismaClient = prisma, activationId = "global-v1") {
  const routes = Router();
  const catalog = new DistributionFeedCandidatesRepository(db);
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
    getLimiter({ window: 1, max: 120 }),
    optionalAuth,
    guardMeasurementIdentity,
    async (req, res) => {
      const parsed = postVideoDeliverySchema.safeParse(req.body);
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
        // Resolve the author from the requested resource; eligibility is checked by the catalog.
        const source = data.replyId
          ? await db.post_reply.findFirst({
              where: { id: data.replyId, post_id: data.postId, deleted: false },
              select: { author_id: true },
            })
          : await db.community_post.findFirst({
              where: { id: data.postId, deleted: false },
              select: { author_id: true },
            });
        const candidate =
          source &&
          (await catalog.lookup({
            professionalId: source.author_id,
            postId: data.postId,
            replyId: data.replyId,
            mediaId: data.mediaId,
            kind: data.replyId ? "response" : "original",
          }));
        if (!candidate) {
          res.json({ status: "unavailable" });
          return;
        }
        const issued = await tracking.issue(
          { userId, visitorKey: data.visitor_id, measurementAllowed: true },
          {
            ...candidate,
            id: randomUUID(),
            issuedAt: new Date(),
            surface: "post",
            expectedMediaUrl: candidate.mediaUrl,
          },
        );
        res.json(
          issued
            ? {
                status: "ready",
                exposureId: issued.exposureId,
                professionalId: candidate.professionalId,
                postId: candidate.postId,
                replyId: candidate.replyId,
                mediaId: candidate.mediaId,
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
