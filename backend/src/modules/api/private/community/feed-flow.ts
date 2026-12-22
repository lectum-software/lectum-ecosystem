import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { getLimiter } from "@/external/limiter";
import prisma from "@/infra/database/prisma";
import { HiddenProfessionalsRepository } from "@/modules/api/private/account/content-preferences/hidden-professionals";
import { HiddenThemesRepository } from "@/modules/api/private/account/content-preferences/hidden-themes";
import { readThemePreferences } from "@/modules/api/private/account/content-preferences/repository";
import {
  allowsInternalMeasurement,
  guardMeasurementIdentity,
} from "@/modules/marketing/internal-measurement";
import {
  FEED_STATE_RETENTION_MS,
  type FeedStateContext,
} from "@/modules/video-distribution/feed-state-repository";
import { createPersistedFeedFlow } from "@/modules/video-distribution/persisted-feed-flow";
import { presentFeedFlowResult } from "./feed-flow-presentation";

const trackingId = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/);
const contextSchema = z.discriminatedUnion("surface", [
  z.object({ surface: z.literal("home") }).strict(),
  z
    .object({
      surface: z.literal("community"),
      communitySlug: z.string().trim().min(1).max(128),
    })
    .strict(),
]);
const identitySchema = z.object({
  visitor_id: trackingId,
  session_id: trackingId,
  measurement_allowed: z.boolean(),
  loadedVideoMemory: z.literal("v1").optional(),
  themeCommunityIds: z.array(z.string().min(1).max(128)).max(500).optional(),
  hiddenCommunityIds: z.array(z.string().min(1).max(128)).max(500).optional(),
  hiddenProfessionalIds: z.array(z.string().min(1).max(128)).max(500).optional(),
  stateId: z.string().uuid(),
  context: contextSchema,
});
export const feedFlowRequestSchema = z.discriminatedUnion("action", [
  identitySchema
    .extend({ action: z.literal("start"), previousStateId: z.string().uuid().optional() })
    .strict()
    .refine((data) => data.previousStateId !== data.stateId),
  identitySchema.extend({ action: z.literal("resume") }).strict(),
  identitySchema
    .extend({
      action: z.literal("advance"),
      revision: z.number().int().min(0).max(2_147_483_646),
    })
    .strict(),
]);

export function distributionFeedFlowRoutes(db: PrismaClient = prisma, activationId = "global-v1") {
  const routes = Router();
  routes.post(
    "",
    (_req, res, next) => {
      res.setHeader("Cache-Control", "no-store");
      if (
        process.env.VIDEO_DISTRIBUTION_FEED_ENABLED !== "true" ||
        process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED !== "true" ||
        process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED !== "true"
      ) {
        res.sendStatus(204);
        return;
      }
      next();
    },
    getLimiter({ window: 1, max: 60 }),
    guardMeasurementIdentity,
    async (req, res) => {
      const parsed = feedFlowRequestSchema.safeParse(req.body);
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
        const context: FeedStateContext =
          data.context.surface === "home"
            ? { surface: "home", communitySlug: null }
            : { surface: "community", communitySlug: data.context.communitySlug };
        if (
          context.surface === "community" &&
          !(await db.community.findFirst({
            where: { slug: context.communitySlug, active: true, deleted: false },
            select: { id: true },
          }))
        ) {
          res.json({ status: "unavailable" });
          return;
        }
        const until = new Date();
        const flow = createPersistedFeedFlow(
          db,
          context,
          {
            from: new Date(until.getTime() - FEED_STATE_RETENTION_MS),
            until,
          },
          activationId,
        );
        const viewer = { userId, visitorKey: data.visitor_id, measurementAllowed: true };
        // Resolve explicit account choices on every transition, including resume.
        const choices =
          userId && context.surface === "home" ? await readThemePreferences(userId, db) : null;
        const hiddenThemeIds =
          context.surface === "home"
            ? userId
              ? await new HiddenThemesRepository(db).list(userId)
              : new Set(data.hiddenCommunityIds ?? [])
            : new Set<string>();
        const hiddenThemes = hiddenThemeIds.size
          ? await db.community.findMany({
              where: { id: { in: [...hiddenThemeIds] } },
              select: { slug: true },
            })
          : [];
        const communityIds =
          context.surface !== "home"
            ? []
            : userId
              ? (choices?.communityIds ?? [])
              : [...new Set(data.themeCommunityIds ?? [])];
        const chosenCommunities = communityIds.length
          ? await db.community.findMany({
              where: { id: { in: communityIds }, active: true, deleted: false },
              select: { id: true, slug: true },
            })
          : [];
        const slugs = new Map(chosenCommunities.map((community) => [community.id, community.slug]));
        const input = {
          // An additive query capability keeps the strict legacy body compatible.
          allowPresentations: req.query.presentation === "v1",
          retireLoadedVideos: data.loadedVideoMemory === "v1",
          hiddenCommunitySlugs: new Set(hiddenThemes.map((theme) => theme.slug)),
          preferredCommunitySlugs: communityIds.flatMap((id) => {
            if (hiddenThemeIds.has(id)) return [];
            const slug = slugs.get(id);
            return slug ? [slug] : [];
          }),
          hiddenProfessionalIds: userId
            ? await new HiddenProfessionalsRepository(db).list(userId)
            : new Set(data.hiddenProfessionalIds ?? []),
        };
        const result =
          data.action === "start"
            ? await flow.start(viewer, input, data.stateId, data.previousStateId)
            : data.action === "resume"
              ? await flow.current(viewer, data.stateId, input)
              : await flow.advance(viewer, data.stateId, data.revision, input);
        res
          .status(result.status === "conflict" ? 409 : 200)
          .json(
            await presentFeedFlowResult(
              db,
              result,
              userId,
              input.hiddenProfessionalIds,
              input.allowPresentations,
            ),
          );
      } catch {
        res.status(503).json({ status: "unavailable" });
      }
    },
  );
  return routes;
}
