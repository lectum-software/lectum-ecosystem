import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma, PrismaClient } from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import { PROFESSIONALS_PER_BATCH } from "./batch-policy";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { exposureContextKey } from "./exposure-context";
import { exposureVideoKey } from "./exposure-video-identity";
import { feedCandidateKey } from "./feed-batch-service";
import type { ObservedFeedMember } from "./observed-feed-batch-service";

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
      candidate: z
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
    const rows = await tx.distribution_video_exposure.findMany({
      where: {
        activation_id: this.activationId,
        visitor_key: owner,
        id: { in: members.map((m) => m.exposureId) },
      },
    });
    return members.every((member) =>
      rows.some(
        (row) =>
          row.id === member.exposureId &&
          row.professional_id === member.professionalId &&
          row.video_key === exposureVideoKey(member.candidate) &&
          row.context_key === exposureContextKey(context.surface, member.candidate.communitySlug) &&
          (context.surface === "home" || context.communitySlug === member.candidate.communitySlug),
      ),
    );
  }

  async create(
    viewer: DistributionViewer,
    context: FeedStateContext,
    trustedMembers: readonly ObservedFeedMember[],
  ) {
    const parsed = membersSchema.safeParse(trustedMembers);
    if (!parsed.success) throw new Error("Invalid feed state");
    const contextKey = this.contextKey(context);
    return this.db.$transaction(async (tx) => {
      const owner = await this.owner(tx, viewer);
      if (!owner || !(await this.bind(tx, owner, context, parsed.data))) return null;
      const now = this.now();
      const row = await tx.distribution_feed_state.create({
        data: {
          id: randomUUID(),
          activation_id: this.activationId,
          actor_user_id: viewer.userId,
          visitor_key: owner,
          context_key: contextKey,
          members: parsed.data,
          created_at: now,
          expires_at: new Date(now.getTime() + FEED_STATE_RETENTION_MS),
        },
      });
      return { id: row.id, revision: row.revision, members: parsed.data };
    });
  }

  async read(viewer: DistributionViewer, context: FeedStateContext, id: string) {
    const contextKey = this.contextKey(context);
    return this.db.$transaction(async (tx) => {
      const owner = await this.owner(tx, viewer);
      if (!owner) return null;
      const row = await tx.distribution_feed_state.findFirst({
        where: {
          id,
          activation_id: this.activationId,
          visitor_key: owner,
          context_key: contextKey,
          expires_at: { gt: this.now() },
        },
      });
      if (!row) return null;
      const parsed = membersSchema.safeParse(row.members);
      return parsed.success ? { id: row.id, revision: row.revision, members: parsed.data } : null;
    });
  }

  async replace(
    viewer: DistributionViewer,
    context: FeedStateContext,
    id: string,
    expectedRevision: number,
    trustedMembers: readonly ObservedFeedMember[],
  ) {
    const parsed = membersSchema.safeParse(trustedMembers);
    if (!parsed.success || !counter.safeParse(expectedRevision).success)
      throw new Error("Invalid feed state");
    const contextKey = this.contextKey(context);
    return this.db.$transaction(async (tx) => {
      const owner = await this.owner(tx, viewer);
      if (!owner || !(await this.bind(tx, owner, context, parsed.data))) return null;
      const result = await tx.distribution_feed_state.updateMany({
        where: {
          id,
          activation_id: this.activationId,
          visitor_key: owner,
          context_key: contextKey,
          revision: expectedRevision,
          expires_at: { gt: this.now() },
        },
        data: { members: parsed.data, revision: { increment: 1 } },
      });
      return result.count === 1
        ? { id, revision: expectedRevision + 1, members: parsed.data }
        : null;
    });
  }

  // Derived snapshots only; never deletes playback evidence or contact results.
  async deleteExpired(limit = 500) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000)
      throw new Error("Invalid feed cleanup limit");
    const now = this.now();
    const rows = await this.db.distribution_feed_state.findMany({
      where: { activation_id: this.activationId, expires_at: { lte: now } },
      orderBy: [{ expires_at: "asc" }, { id: "asc" }],
      take: limit,
      select: { id: true },
    });
    const result = await this.db.distribution_feed_state.deleteMany({
      where: {
        id: { in: rows.map((row) => row.id) },
        activation_id: this.activationId,
        expires_at: { lte: now },
      },
    });
    return result.count;
  }
}
