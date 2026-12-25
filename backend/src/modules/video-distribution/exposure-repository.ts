import type { PrismaClient } from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { qualifiedExposure } from "./exposure-policy";
import { isExposureWritable } from "./exposure-retention-policy";
import { retainWritableExposure } from "./exposure-write-lock";
import { retainOpenPerformanceDay } from "./performance-day-lock";
import { assertRawPerformanceWindow } from "./raw-performance-window";
import { type MeasuredPlaybackInterval, measuredRetention } from "./retention-snapshot";
import { lockLearningOwners, rememberVideoEvidence } from "./video-memory-repository";

// Issued by the server after catalog validation, never copied from a client body.
// An exposure ID is reused for every heartbeat/retry of the same delivered item.
export type IssuedVideoExposure = {
  id: string;
  professionalId: string;
  videoKey: string;
  contextKey: string;
  issuedAt: Date;
  durationMs?: number | null;
};

export class DistributionExposureRepository {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    private readonly mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
    private readonly now = () => new Date(),
  ) {}

  async record(
    viewer: DistributionViewer,
    issued: IssuedVideoExposure,
    // Complete normalized cumulative snapshot on the exposure clock, not deltas.
    intervals: readonly MeasuredPlaybackInterval[],
  ) {
    if (!viewer.measurementAllowed || (!viewer.userId && !viewer.visitorKey))
      return "not-permitted" as const;
    const now = this.now();
    const elapsed = now.getTime() - issued.issuedAt.getTime();
    if (
      !issued.id.trim() ||
      issued.id.length > 128 ||
      !issued.videoKey.trim() ||
      issued.videoKey.length > 1024 ||
      !issued.contextKey.trim() ||
      issued.contextKey.length > 128 ||
      !issued.professionalId ||
      !Number.isSafeInteger(elapsed) ||
      elapsed < 0 ||
      intervals.length > 1000 ||
      intervals.some((interval) => interval.endMs > elapsed)
    )
      throw new Error("Invalid exposure snapshot");
    const evidence = qualifiedExposure(intervals);
    if (
      issued.durationMs != null &&
      (!Number.isSafeInteger(issued.durationMs) ||
        issued.durationMs <= 0 ||
        issued.durationMs > 2_147_483_647)
    )
      throw new Error("Invalid exposure media duration");
    const retention = measuredRetention(intervals, issued.durationMs);
    if (evidence.effectiveVisiblePlaybackMs > 2_147_483_647)
      throw new Error("Invalid exposure duration");
    if (viewer.userId === issued.professionalId) return "self-view" as const;

    return this.db.$transaction(async (tx) => {
      if (!(await retainOpenPerformanceDay(tx, this.activationId, issued.issuedAt)))
        return "unavailable" as const;
      const activation = await tx.distribution_activation.findUnique({
        where: { id: this.activationId },
      });
      if (!activation) return "disabled" as const;
      if (issued.issuedAt < activation.activated_at) return "historical" as const;
      if (viewer.userId) {
        const actor = await tx.user.findFirst({
          where: { id: viewer.userId, active: true, deleted: false },
          select: { id: true },
        });
        if (!actor || !(await this.mayMeasure(actor.id))) return "not-permitted" as const;
      }
      const guestKey = viewer.visitorKey ? `v:${viewer.visitorKey}` : null;
      const visitorKey = viewer.userId ? `u:${viewer.userId}` : guestKey!;
      await lockLearningOwners(tx, [visitorKey]);
      if (!viewer.userId && guestKey) {
        const claim = await tx.distribution_visitor_claim.findUnique({
          where: { visitor_key: guestKey },
        });
        if (claim) return "not-permitted" as const;
      }
      const professional = await tx.user.findFirst({
        where: { id: issued.professionalId, role: "psicologo", active: true, deleted: false },
        select: { id: true },
      });
      if (!professional) return "unavailable" as const;
      // Hash collisions only serialize unrelated requests; identity remains the full ID.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(422, hashtext(${issued.id}))`;
      if (!isExposureWritable(issued.issuedAt, this.now())) return "unavailable" as const;
      const existing = await tx.distribution_video_exposure.findUnique({
        where: { id: issued.id },
      });
      if (existing) {
        if (
          existing.activation_id !== this.activationId ||
          existing.visitor_key !== visitorKey ||
          existing.professional_id !== issued.professionalId ||
          existing.video_key !== issued.videoKey ||
          existing.context_key !== issued.contextKey ||
          existing.duration_ms !== (issued.durationMs ?? null) ||
          existing.issued_at.getTime() !== issued.issuedAt.getTime()
        )
          return "conflict" as const;
        const retentionData = retention
          ? {
              unique_watched_ms: Math.max(
                existing.unique_watched_ms ?? 0,
                retention.uniqueWatchedMs,
              ),
              retention_effective_ms: Math.max(
                existing.retention_effective_ms ?? 0,
                retention.effectiveVisiblePlaybackMs,
              ),
              retention_tier: Math.max(existing.retention_tier ?? 0, retention.tier),
            }
          : {};
        const retentionChanged =
          retention &&
          (existing.unique_watched_ms !== retentionData.unique_watched_ms ||
            existing.retention_effective_ms !== retentionData.retention_effective_ms ||
            existing.retention_tier !== retentionData.retention_tier);
        if (evidence.effectiveVisiblePlaybackMs <= existing.effective_ms && !retentionChanged) {
          await rememberVideoEvidence(tx, existing);
          return "unchanged" as const;
        }
        const updated = await tx.distribution_video_exposure.update({
          where: { id: issued.id },
          data: {
            effective_ms: Math.max(existing.effective_ms, evidence.effectiveVisiblePlaybackMs),
            qualified: existing.qualified || evidence.qualified,
            ...retentionData,
          },
        });
        await rememberVideoEvidence(tx, updated);
        return "updated" as const;
      }
      const created = await tx.distribution_video_exposure.create({
        data: {
          id: issued.id,
          activation_id: this.activationId,
          professional_id: issued.professionalId,
          actor_user_id: viewer.userId,
          visitor_key: visitorKey,
          video_key: issued.videoKey,
          context_key: issued.contextKey,
          issued_at: issued.issuedAt,
          effective_ms: evidence.effectiveVisiblePlaybackMs,
          qualified: evidence.qualified,
          duration_ms: issued.durationMs,
          unique_watched_ms: retention?.uniqueWatchedMs,
          retention_effective_ms: retention?.effectiveVisiblePlaybackMs,
          retention_tier: retention?.tier,
        },
      });
      await rememberVideoEvidence(tx, created);
      return "created" as const;
    });
  }

  // Called only after current catalog/ownership validation by the tracking service.
  async finish(viewer: DistributionViewer, exposureId: string, playbackReliable?: boolean) {
    if (!viewer.measurementAllowed || (!viewer.userId && !viewer.visitorKey)) return false;
    return this.db.$transaction(async (tx) => {
      if (!(await retainWritableExposure(tx, exposureId, this.now))) return false;
      const owner = viewer.userId ? `u:${viewer.userId}` : `v:${viewer.visitorKey}`;
      await lockLearningOwners(tx, [owner]);
      if (viewer.userId) {
        const actor = await tx.user.findFirst({
          where: { id: viewer.userId, active: true, deleted: false },
          select: { id: true },
        });
        if (!actor || !(await this.mayMeasure(actor.id))) return false;
      } else if (await tx.distribution_visitor_claim.findUnique({ where: { visitor_key: owner } }))
        return false;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(422, hashtext(${exposureId}))`;
      const row = await tx.distribution_video_exposure.findFirst({
        where: {
          id: exposureId,
          activation_id: this.activationId,
          visitor_key: owner,
          actor_user_id: viewer.userId,
        },
      });
      if (
        !row ||
        row.professional_id === viewer.userId ||
        !isExposureWritable(row.issued_at, this.now())
      )
        return false;
      await tx.distribution_video_exposure.update({
        where: { id: row.id },
        data: {
          closed_at: row.closed_at ?? this.now(),
          // Unknown/failed closure cannot be upgraded by a retry or old client.
          playback_reliable: row.closed_at
            ? row.playback_reliable === true && playbackReliable === true
            : (playbackReliable ?? null),
        },
      });
      await rememberVideoEvidence(tx, row, true);
      return true;
    });
  }

  // Qualified opportunities only, not conversion denominators or synthetic clicks.
  async qualifiedCounts(professionalId: string, contextKey: string, videoKeys: readonly string[]) {
    if (videoKeys.length > 100) throw new Error("Exposure count page too large");
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
          select: { activated_at: true },
        });
        if (!activation) return new Map<string, number>();
        await assertRawPerformanceWindow(tx, this.activationId, activation.activated_at);
        const rows = await tx.distribution_video_exposure.groupBy({
          by: ["video_key"],
          where: {
            activation_id: this.activationId,
            professional_id: professionalId,
            context_key: contextKey,
            video_key: { in: [...new Set(videoKeys)] },
            qualified: true,
          },
          _count: { _all: true },
        });
        return new Map(rows.map((row) => [row.video_key, row._count._all]));
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
