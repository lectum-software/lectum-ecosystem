import type {
  distribution_video_exposure,
  Prisma,
  PrismaClient,
} from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { rememberThemeEvidence } from "./theme-memory-repository";

export async function lockLearningOwners(tx: Prisma.TransactionClient, keys: readonly string[]) {
  for (const key of [...new Set(keys)].sort())
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(471, hashtext(${key}))`;
}

// Receives server-validated persisted evidence, never flags from a client request.
export async function rememberVideoEvidence(
  tx: Prisma.TransactionClient,
  row: distribution_video_exposure,
  closed = false,
) {
  const seen = row.qualified;
  const skipped =
    closed &&
    !seen &&
    row.duration_ms !== null &&
    row.duration_ms > 0 &&
    row.unique_watched_ms !== null &&
    row.unique_watched_ms < row.duration_ms &&
    row.retention_tier !== null &&
    row.retention_effective_ms !== null &&
    row.retention_effective_ms > 0 &&
    row.retention_effective_ms < 2000;
  if (!seen && !skipped) return false;
  await lockLearningOwners(tx, [row.visitor_key]);
  const boundary = await tx.distribution_learning_boundary.findUnique({
    where: { visitor_key: row.visitor_key },
  });
  if (boundary && row.issued_at <= boundary.reset_at) return false;
  await rememberThemeEvidence(tx, row);
  const where = {
    activation_id_visitor_key_video_key: {
      activation_id: row.activation_id,
      visitor_key: row.visitor_key,
      video_key: row.video_key,
    },
  };
  const existing = await tx.distribution_video_memory.findUnique({ where });
  if (
    existing &&
    (existing.professional_id !== row.professional_id ||
      existing.actor_user_id !== row.actor_user_id)
  )
    throw new Error("Conflicting video memory ownership");
  if (
    existing &&
    (!seen || existing.seen) &&
    (!skipped || existing.skipped) &&
    existing.last_exposure_at &&
    existing.last_exposure_at >= row.issued_at
  )
    return true;
  await tx.distribution_video_memory.upsert({
    where,
    create: {
      activation_id: row.activation_id,
      visitor_key: row.visitor_key,
      video_key: row.video_key,
      professional_id: row.professional_id,
      actor_user_id: row.actor_user_id,
      seen,
      skipped,
      last_exposure_at: row.issued_at,
    },
    update: {
      seen: seen || existing?.seen || false,
      skipped: skipped || existing?.skipped || false,
      last_exposure_at:
        existing?.last_exposure_at && existing.last_exposure_at > row.issued_at
          ? existing.last_exposure_at
          : row.issued_at,
    },
  });
  return true;
}

export class DistributionVideoMemory {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    private readonly mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
  ) {}

  async read(viewer: DistributionViewer, videoKeys: readonly string[], observedSince?: Date) {
    const empty = () => ({
      permitted: false,
      seenVideoKeys: new Set<string>(),
      skippedVideoKeys: new Set<string>(),
      recentVideoKeys: new Set<string>(),
    });
    if (!viewer.measurementAllowed || (!viewer.userId && !viewer.visitorKey)) return empty();
    if (videoKeys.length > 10000 || videoKeys.some((key) => !key.trim() || key.length > 1024))
      throw new Error("Invalid video memory query");
    if (observedSince && !Number.isFinite(observedSince.getTime()))
      throw new Error("Invalid video memory boundary");
    return this.db.$transaction(
      async (tx) => {
        let owner: Prisma.distribution_video_memoryWhereInput;
        if (viewer.userId) {
          const actor = await tx.user.findFirst({
            where: { id: viewer.userId, active: true, deleted: false },
            select: { id: true },
          });
          if (!actor || !(await this.mayMeasure(actor.id))) return empty();
          const aliases = await tx.distribution_visitor_claim.findMany({
            where: { user_id: actor.id },
            select: { visitor_key: true },
          });
          owner = {
            OR: [
              { visitor_key: `u:${actor.id}`, actor_user_id: actor.id },
              {
                visitor_key: { in: aliases.map((alias) => alias.visitor_key) },
                OR: [{ actor_user_id: null }, { actor_user_id: actor.id }],
              },
            ],
          };
        } else {
          const key = `v:${viewer.visitorKey}`;
          if (await tx.distribution_visitor_claim.findUnique({ where: { visitor_key: key } }))
            return empty();
          owner = { visitor_key: key, actor_user_id: null };
        }
        const rows = await tx.distribution_video_memory.findMany({
          where: {
            ...owner,
            activation_id: this.activationId,
            video_key: { in: [...new Set(videoKeys)] },
          },
          select: { video_key: true, seen: true, skipped: true, updated_at: true },
        });
        const seenVideoKeys = new Set(rows.filter((row) => row.seen).map((row) => row.video_key));
        const skippedVideoKeys = new Set(
          rows
            .filter((row) => row.skipped && !seenVideoKeys.has(row.video_key))
            .map((row) => row.video_key),
        );
        const recentVideoKeys = new Set(
          rows
            .filter((row) => observedSince && row.updated_at >= observedSince)
            .map((row) => row.video_key),
        );
        return { permitted: true, seenVideoKeys, skippedVideoKeys, recentVideoKeys };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
