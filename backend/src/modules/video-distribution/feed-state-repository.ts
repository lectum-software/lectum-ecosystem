import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma, PrismaClient } from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import { OTHER_POSTS_BEFORE_REPEAT, PROFESSIONALS_PER_BATCH } from "./batch-policy";
import type { DistributionViewer } from "./contacted-professionals-repository";
import {
  ExplorationBudgetConflict,
  type ExplorationChoice,
  prepareExplorationCommit,
} from "./exploration-budget-repository";
import { exposureContextKey } from "./exposure-context";
import { isExposureWritable } from "./exposure-retention-policy";
import { exposureVideoKey } from "./exposure-video-identity";
import { retainWritableExposure } from "./exposure-write-lock";
import { feedCandidateKey } from "./feed-batch-service";
import type { ObservedFeedMember } from "./observed-feed-batch-service";
import { lockLearningOwners, rememberVideoEvidence } from "./video-memory-repository";

const key = z.string().min(1).max(1024);
const counter = z.number().int().min(0).max(2_147_483_646);
const membersSchema = z
  .array(
    z.object({
      professionalId: key,
      videoId: key,
      exposureId: key,
      interestedBatches: counter,
      weakBatches: counter,
      closed: z.boolean(),
      candidate: z.union([
        z
          .object({
            professionalId: key,
            postId: key,
            replyId: key.nullable(),
            mediaId: key.nullable(),
            mediaUrl: z.string().min(1).max(8192),
            communitySlug: key,
            kind: z.enum(["original", "response"]),
          })
          .strict(),
        z
          .object({
            professionalId: key,
            profileId: key,
            postId: z.null(),
            replyId: z.null(),
            mediaId: z.null(),
            mediaUrl: z.string().min(1).max(8192),
            communitySlug: z.literal(""),
            kind: z.literal("presentation"),
          })
          .strict(),
      ]),
    }),
  )
  .max(PROFESSIONALS_PER_BATCH)
  .superRefine((members, ctx) => {
    if (
      new Set(members.map((m) => m.professionalId)).size !== members.length ||
      new Set(members.map((m) => m.exposureId)).size !== members.length ||
      members.some(
        (m) =>
          m.professionalId !== m.candidate.professionalId ||
          m.videoId !== feedCandidateKey(m.candidate),
      )
    ) {
      ctx.addIssue({ code: "custom", message: "Invalid feed members" });
    }
  });

export type FeedStateContext =
  | { surface: "home"; communitySlug: null }
  | { surface: "community"; communitySlug: string };

export const FEED_STATE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

// Internal snapshots only. No route may accept members/counters from a browser.
export class DistributionFeedStateRepository {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    private readonly mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
    private readonly now = () => new Date(),
  ) {}

  private contextKey(context: FeedStateContext) {
    if (
      (context.surface !== "home" && context.surface !== "community") ||
      (context.surface === "home" && context.communitySlug !== null) ||
      (context.surface === "community" && !key.safeParse(context.communitySlug).success)
    )
      throw new Error("Invalid feed context");
    return exposureContextKey(context.surface, context.communitySlug ?? "");
  }

  private async owner(tx: Prisma.TransactionClient, viewer: DistributionViewer) {
    if (!viewer.measurementAllowed || (!viewer.userId && !viewer.visitorKey)) return null;
    if (!(await tx.distribution_activation.findUnique({ where: { id: this.activationId } })))
      return null;
    if (viewer.userId) {
      const actor = await tx.user.findFirst({
        where: { id: viewer.userId, active: true, deleted: false },
        select: { id: true },
      });
      return actor && (await this.mayMeasure(actor.id)) ? `u:${actor.id}` : null;
    }
    const guestKey = `v:${viewer.visitorKey}`;
    const claim = await tx.distribution_visitor_claim.findUnique({
      where: { visitor_key: guestKey },
    });
    return claim ? null : guestKey;
  }

  private async bind(
    tx: Prisma.TransactionClient,
    owner: string,
    context: FeedStateContext,
    members: readonly ObservedFeedMember[],
  ) {
    const boundary = await tx.distribution_learning_boundary.findUnique({
      where: { visitor_key: owner },
    });
    const rows = await tx.distribution_video_exposure.findMany({
      where: {
        activation_id: this.activationId,
        visitor_key: owner,
        id: { in: members.map((m) => m.exposureId) },
        ...(boundary ? { issued_at: { gt: boundary.reset_at } } : {}),
      },
    });
    return members.every((member) =>
      rows.some(
        (row) =>
          row.id === member.exposureId &&
          row.professional_id === member.professionalId &&
          row.video_key === exposureVideoKey(member.candidate) &&
          row.context_key === exposureContextKey(context.surface, member.candidate.communitySlug) &&
          (member.candidate.kind === "presentation" ||
            context.surface === "home" ||
            context.communitySlug === member.candidate.communitySlug),
      ),
    );
  }

  private async appendHistory(
    tx: Prisma.TransactionClient,
    id: string,
    members: readonly ObservedFeedMember[],
  ) {
    const latest = await tx.distribution_feed_delivery.aggregate({
      where: { state_id: id },
      _max: { ordinal: true },
    });
    const offset = (latest._max.ordinal ?? -1) + 1;
    await tx.distribution_feed_delivery.createMany({
      data: members.map((member, index) => ({
        state_id: id,
        video_id: member.videoId,
        post_id: member.candidate.postId,
        ordinal: offset + index,
      })),
      skipDuplicates: true,
    });
  }

  private async history(
    tx: Prisma.TransactionClient,
    id: string,
    fallback: readonly ObservedFeedMember[],
  ) {
    const rows = await tx.distribution_feed_delivery.findMany({
      where: { state_id: id },
      orderBy: { ordinal: "asc" },
      select: { video_id: true, post_id: true },
    });
    // Pre-expansion snapshots have no history; keep their current delivery order.
    const deliveries = rows.length
      ? rows
      : fallback.map((member) => ({
          video_id: member.videoId,
          post_id: member.candidate.postId,
        }));
    return {
      deliveredVideoIds: deliveries.map((row) => row.video_id),
      recentPostIds: deliveries
        .flatMap((row) => (row.post_id ? [row.post_id] : []))
        .slice(-(OTHER_POSTS_BEFORE_REPEAT + 1)),
    };
  }

  async create(
    viewer: DistributionViewer,
    context: FeedStateContext,
    trustedMembers: readonly ObservedFeedMember[],
    requestedId?: string,
    source?: { id: string; revision: number },
    choices?: readonly ExplorationChoice[],
  ) {
    const parsed = membersSchema.safeParse(trustedMembers);
    if (!parsed.success) throw new Error("Invalid feed state");
    if (requestedId !== undefined && !z.string().uuid().safeParse(requestedId).success)
      throw new Error("Invalid feed state id");
    if (
      source &&
      (!z.string().uuid().safeParse(source.id).success ||
        !counter.safeParse(source.revision).success ||
        source.id === requestedId)
    )
      throw new Error("Invalid previous feed state");
    const id = requestedId ?? randomUUID();
    const contextKey = this.contextKey(context);
    return this.db.$transaction(async (tx) => {
      const owner = await this.owner(tx, viewer);
      if (!owner) return null;
      await lockLearningOwners(tx, [owner]);
      if (
        (await this.owner(tx, viewer)) !== owner ||
        !(await this.bind(tx, owner, context, parsed.data))
      )
        return null;
      const now = this.now();
      if (await tx.distribution_feed_state.findUnique({ where: { id }, select: { id: true } }))
        return null;
      if (
        source &&
        !(await tx.distribution_feed_state.findFirst({
          where: {
            id: source.id,
            revision: source.revision,
            activation_id: this.activationId,
            visitor_key: owner,
            context_key: contextKey,
            expires_at: { gt: now },
          },
          select: { id: true },
        }))
      )
        return null;
      const commitBudget = choices
        ? await prepareExplorationCommit(tx, this.activationId, choices, parsed.data, 0)
        : async () => {};
      if (!commitBudget) throw new ExplorationBudgetConflict();
      const inserted = await tx.distribution_feed_state.createMany({
        data: {
          id,
          activation_id: this.activationId,
          actor_user_id: viewer.userId,
          visitor_key: owner,
          context_key: contextKey,
          members: parsed.data,
          batch_number: parsed.data.length ? 1 : 0,
          created_at: now,
          expires_at: new Date(now.getTime() + FEED_STATE_RETENTION_MS),
        },
        skipDuplicates: true,
      });
      if (!inserted.count) return null;
      await this.appendHistory(tx, id, parsed.data);
      await commitBudget();
      return {
        id,
        revision: 0,
        startedAt: now,
        batchNumber: parsed.data.length ? 1 : 0,
        members: parsed.data,
        history: await this.history(tx, id, parsed.data),
      };
    });
  }

  async read(viewer: DistributionViewer, context: FeedStateContext, id: string) {
    return this.readSnapshot(viewer, context, id);
  }

  async latest(viewer: DistributionViewer, context: FeedStateContext) {
    return this.readSnapshot(viewer, context);
  }

  // Opaque IDs cannot be reused, even when expired or owned by somebody else.
  async isReserved(id: string) {
    return Boolean(
      await this.db.distribution_feed_state.findUnique({
        where: { id },
        select: { id: true },
      }),
    );
  }

  private async readSnapshot(viewer: DistributionViewer, context: FeedStateContext, id?: string) {
    const contextKey = this.contextKey(context);
    return this.db.$transaction(
      async (tx) => {
        const owner = await this.owner(tx, viewer);
        if (!owner) return null;
        const row = await tx.distribution_feed_state.findFirst({
          where: {
            ...(id === undefined ? {} : { id }),
            activation_id: this.activationId,
            visitor_key: owner,
            context_key: contextKey,
            expires_at: { gt: this.now() },
          },
          orderBy: [{ created_at: "desc" }, { id: "desc" }],
        });
        if (!row) return null;
        const parsed = membersSchema.safeParse(row.members);
        return parsed.success
          ? {
              id: row.id,
              revision: row.revision,
              startedAt: row.created_at,
              batchNumber: row.batch_number,
              members: parsed.data,
              history: await this.history(tx, row.id, parsed.data),
            }
          : null;
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async replace(
    viewer: DistributionViewer,
    context: FeedStateContext,
    id: string,
    expectedRevision: number,
    trustedMembers: readonly ObservedFeedMember[],
    choices?: readonly ExplorationChoice[],
  ) {
    const parsed = membersSchema.safeParse(trustedMembers);
    if (!parsed.success || !counter.safeParse(expectedRevision).success)
      throw new Error("Invalid feed state");
    const contextKey = this.contextKey(context);
    return this.db.$transaction(async (tx) => {
      const owner = await this.owner(tx, viewer);
      if (!owner) return null;
      await lockLearningOwners(tx, [owner]);
      if (
        (await this.owner(tx, viewer)) !== owner ||
        !(await this.bind(tx, owner, context, parsed.data))
      )
        return null;
      const where = {
        id,
        activation_id: this.activationId,
        visitor_key: owner,
        context_key: contextKey,
        revision: expectedRevision,
        expires_at: { gt: this.now() },
      };
      const existing = await tx.distribution_feed_state.findFirst({ where });
      if (!existing) return null;
      const batchNumber = parsed.data.length
        ? (existing.batch_number ?? 0) + 1
        : existing.batch_number;
      if (batchNumber !== null && batchNumber > 2_147_483_647) return null;
      const before = membersSchema.safeParse(existing.members);
      if (!before.success) return null;
      const history = await this.history(tx, id, before.data);
      const commitBudget = choices
        ? await prepareExplorationCommit(
            tx,
            this.activationId,
            choices,
            parsed.data,
            history.deliveredVideoIds.length,
          )
        : async () => {};
      if (!commitBudget) throw new ExplorationBudgetConflict();
      const result = await tx.distribution_feed_state.updateMany({
        where,
        data: {
          members: parsed.data,
          revision: { increment: 1 },
          batch_number: batchNumber,
        },
      });
      if (result.count !== 1) return null;
      await this.appendHistory(tx, id, [...before.data, ...parsed.data]);
      await commitBudget();
      return {
        id,
        revision: expectedRevision + 1,
        startedAt: existing.created_at,
        batchNumber,
        members: parsed.data,
        history: await this.history(tx, id, parsed.data),
      };
    });
  }

  // A close event is not evidence of rejection; interest still reads server measurements.
  async closeObservation(
    viewer: DistributionViewer,
    id: string,
    expectedRevision: number,
    exposureId: string,
  ): Promise<{ status: "accepted"; revision: number } | { status: "unavailable" | "conflict" }> {
    if (
      !key.safeParse(id).success ||
      !key.safeParse(exposureId).success ||
      !counter.safeParse(expectedRevision).success
    )
      throw new Error("Invalid observation closure");
    return this.db.$transaction(async (tx) => {
      const writableExposure = await retainWritableExposure(tx, exposureId, this.now);
      const owner = await this.owner(tx, viewer);
      if (!owner) return { status: "unavailable" };
      await lockLearningOwners(tx, [owner]);
      if ((await this.owner(tx, viewer)) !== owner) return { status: "unavailable" };
      const where = {
        id,
        activation_id: this.activationId,
        visitor_key: owner,
        expires_at: { gt: this.now() },
      };
      const row = await tx.distribution_feed_state.findFirst({ where });
      if (!row) return { status: "unavailable" };
      const parsed = membersSchema.safeParse(row.members);
      if (!parsed.success) return { status: "unavailable" };
      const member = parsed.data.find((item) => item.exposureId === exposureId);
      if (!member) return { status: "unavailable" };
      if (expectedRevision > row.revision) return { status: "conflict" };
      const remember = async () => {
        const exposure = await tx.distribution_video_exposure.findFirst({
          where: {
            id: exposureId,
            activation_id: this.activationId,
            visitor_key: owner,
            professional_id: member.professionalId,
            video_key: exposureVideoKey(member.candidate),
          },
        });
        if (writableExposure && exposure && isExposureWritable(exposure.issued_at, this.now()))
          await rememberVideoEvidence(tx, exposure, true);
      };
      // A retry may carry the pre-close revision, but cannot close a different delivery.
      if (member.closed) {
        await remember();
        return { status: "accepted", revision: row.revision };
      }
      if (expectedRevision !== row.revision) return { status: "conflict" };
      const result = await tx.distribution_feed_state.updateMany({
        where: { ...where, revision: expectedRevision },
        data: {
          members: parsed.data.map((item) =>
            item.exposureId === exposureId ? { ...item, closed: true } : item,
          ),
          revision: { increment: 1 },
        },
      });
      if (result.count === 1) await remember();
      return result.count === 1
        ? { status: "accepted", revision: expectedRevision + 1 }
        : { status: "conflict" };
    });
  }

  // Keep opaque IDs reserved: old requests must never recreate expired navigation.
  async clearExpired(limit = 500) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000)
      throw new Error("Invalid feed cleanup limit");
    const now = this.now();
    return this.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT s.id FROM distribution_feed_states s
        WHERE s.activation_id = ${this.activationId} AND s.expires_at <= ${now}
          AND (s.members <> '[]'::jsonb OR s.batch_number IS DISTINCT FROM 0
            OR EXISTS (SELECT 1 FROM distribution_feed_deliveries d WHERE d.state_id = s.id))
        ORDER BY s.expires_at, s.id LIMIT ${limit} FOR UPDATE OF s SKIP LOCKED
      `;
      if (!rows.length) return 0;
      const ids = rows.map((row) => row.id);
      await tx.distribution_feed_state.updateMany({
        where: { id: { in: ids } },
        data: { members: [], batch_number: 0 },
      });
      await tx.distribution_feed_delivery.deleteMany({ where: { state_id: { in: ids } } });
      return rows.length;
    });
  }
}
