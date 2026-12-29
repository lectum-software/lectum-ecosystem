import type { Request } from "express";
import { z } from "zod";
import { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/modules/muse-capture/database";
import { MuseError, type Principal } from "../DTOs";
import { AccessRepository } from "../repositories/AccessRepository";
import { parse } from "../validator";
import { feedSchema } from "../validator/feed";
import { localTimestamp } from "./analytics";

const schema = feedSchema.extend({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  video: z.string().min(1).max(150).optional(),
  psychologist: z.string().min(1).max(150).optional(),
});
export async function dailySummary(req: Request, principal: Principal) {
  const q = parse(schema, req.query);
  const days = (Date.parse(q.to) - Date.parse(q.from)) / 86400000;
  for (const date of [q.from, q.to]) {
    const d = new Date(`${date}T00:00:00Z`);
    if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== date)
      throw new MuseError(400, "muse_invalid_request");
  }
  if (days < 1 || days > 366 || q.to > localTimestamp(new Date()).slice(0, 10))
    throw new MuseError(400, "muse_invalid_request");
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
      const runs = await tx.muse_daily_run.findMany({
        where: { day: { gte: q.from, lt: q.to }, expires_at: { gt: new Date() } },
        orderBy: { day: "asc" },
      });
      const revision = runs.map((r) => [r.day, r.revision]);
      const access = new AccessRepository();
      const { cursor, ...filters } = q;
      const state = await access.page(
        principal,
        JSON.stringify({ daily: filters, revision }),
        cursor,
      );
      const items = runs.length
        ? await tx.muse_daily_rollup.findMany({
            where: {
              day: { in: runs.map((r) => r.day) },
              ...(state.after ? { id: { gt: state.after } } : {}),
              ...(q.surface ? { surface: q.surface } : {}),
              ...(q.community ? { community: q.community } : {}),
              ...(q.video ? { video_code: q.video } : {}),
              ...(q.psychologist ? { professional_id: q.psychologist } : {}),
              professional: { role: "psicologo", deleted: false },
            },
            orderBy: { id: "asc" },
            take: q.limit + 1,
            select: {
              id: true,
              day: true,
              video_code: true,
              professional_id: true,
              surface: true,
              community: true,
              policy_version: true,
              algorithm_version: true,
              summary: true,
            },
          })
        : [];
      const more = items.length > q.limit;
      const page = items.slice(0, q.limit);
      return {
        rows: page.length,
        data: {
          items: page.map((row) => ({
            ...row,
            theme: null,
            theme_unavailable_reason: "not_recorded_authoritatively",
          })),
          timezone: "America/Sao_Paulo",
          from: q.from,
          to_exclusive: q.to,
          source: "daily_snapshot_only;never_add_to_live_series",
          current_day_included: false,
          snapshots: runs.map((r) => ({
            day: r.day,
            observed_at: r.observed_at.toISOString(),
            expires_at: r.expires_at.toISOString(),
            definition: r.definition,
          })),
          coverage: {
            days_with_snapshot: runs.length,
            requested_days: days,
            missing_days_reason: "not_prepared_or_expired;not_zero",
            late_events: "only_if_refreshed_before_source_expiry",
          },
          page: {
            limit: q.limit,
            next_cursor: more
              ? await access.next(principal, { ...state, after: page.at(-1)!.id })
              : null,
          },
        },
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 15000 },
  );
}
