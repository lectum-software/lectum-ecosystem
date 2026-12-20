import type { Request, Response } from "express";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { error500, send } from "@/helpers/return";
import prisma from "@/infra/database/prisma";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import { DistributionFeedExposureDelivery } from "@/modules/video-distribution/feed-exposure-delivery";
import { deliveryIdentitySchema } from "../validator/feed-delivery";
import { feed, posts } from "./services";

export function createFeedDeliveryHandler(
  mode: "feed" | "community",
  db: PrismaClient = prisma,
  activationId = "global-v1",
) {
  const delivery = new DistributionFeedExposureDelivery(db, activationId);
  return async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "private, no-store");
    try {
      const resolved =
        mode === "feed"
          ? await feed(req as unknown as Parameters<typeof feed>[0])
          : await posts(req as unknown as Parameters<typeof posts>[0]);
      if (
        resolved.status !== 200 ||
        process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED !== "true" ||
        process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED !== "true"
      )
        return send(res, resolved);
      const identity = deliveryIdentitySchema.safeParse(req.b);
      if (!identity.success) return send(res, resolved);
      const userId = req.auth?.id ?? null;
      try {
        if (!(await allowsInternalMeasurement(identity.data.measurement_allowed, userId)))
          return send(res, resolved);
        const session = await db.visitor_session.findFirst({
          where: {
            visitor_id: identity.data.visitor_id,
            session_id: identity.data.session_id,
            deleted: false,
            ...(userId ? { OR: [{ user_id: null }, { user_id: userId }] } : { user_id: null }),
          },
          select: { id: true },
        });
        if (!session) return send(res, resolved);
        const community =
          mode === "community" ||
          Boolean((req as unknown as { q: { community?: string } }).q.community);
        const data = await delivery.decorate(
          resolved.data.data,
          {
            userId,
            visitorKey: identity.data.visitor_id,
            measurementAllowed: true,
          },
          community ? "community" : "home",
        );
        return send(res, { ...resolved, data: { ...resolved.data, data } });
      } catch {
        return send(res, resolved);
      }
    } catch (err) {
      return error500(res, "community_feed", err);
    }
  };
}
