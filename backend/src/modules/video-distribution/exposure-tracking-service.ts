import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import { recordMeasurementDelivery } from "@/modules/video-measurement/delivery";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { type ExposureSurface, exposureContextKey } from "./exposure-context";
import { DistributionExposureRepository } from "./exposure-repository";
import { isExposureWritable } from "./exposure-retention-policy";
import { exposureVideoKey, exposureVideoLocator } from "./exposure-video-identity";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import { DistributionPresentationCandidates } from "./presentation-candidates-repository";
import { measuredRetention, trustedVideoDurationMs } from "./retention-snapshot";

const intervalSchema = z
  .object({
    startMs: z.number().int().min(0).max(2_147_483_647),
    endMs: z.number().int().min(1).max(2_147_483_647),
    visibleFraction: z.number().min(0).max(1),
    playing: z.boolean(),
    buffering: z.boolean(),
    documentVisible: z.boolean(),
    mediaStartMs: z.number().int().min(0).max(2_147_483_647).optional(),
    mediaEndMs: z.number().int().min(1).max(2_147_483_647).optional(),
    playbackRate: z.number().positive().max(16).optional(),
  })
  .strict()
  .refine((interval) => interval.endMs > interval.startMs)
  .refine((interval) => {
    const count = [interval.mediaStartMs, interval.mediaEndMs, interval.playbackRate].filter(
      (value) => value !== undefined,
    ).length;
    return count === 0 || count === 3;
  });

export const exposureHeartbeatSchema = z
  .object({
    exposureId: z.string().min(1).max(128),
    intervals: z.array(intervalSchema).max(1000),
  })
  .strict();

type ParsedLocator = NonNullable<ReturnType<typeof exposureVideoLocator>>;
type Locator =
  | Extract<ParsedLocator, { kind: "original" | "response" }>
  | Pick<Extract<ParsedLocator, { kind: "presentation" }>, "professionalId" | "kind" | "profileId">;
type Delivery = Locator & {
  id: string;
  issuedAt: Date;
  expectedMediaUrl?: string;
  deferMeasurement?: boolean;
  surface: ExposureSurface;
};

export class DistributionExposureTracking {
  private readonly catalog: DistributionFeedCandidatesRepository;
  private readonly exposures: DistributionExposureRepository;
  private readonly presentations: DistributionPresentationCandidates;

  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    private readonly mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
    private readonly now = () => new Date(),
  ) {
    this.catalog = new DistributionFeedCandidatesRepository(db);
    this.presentations = new DistributionPresentationCandidates(db);
    this.exposures = new DistributionExposureRepository(db, activationId, mayMeasure, now);
  }

  private lookup(locator: Locator) {
    return locator.kind === "presentation"
      ? this.presentations.lookup(locator.professionalId, locator.profileId)
      : this.catalog.lookup(locator);
  }

  private async permitted(viewer: DistributionViewer) {
    return (
      viewer.measurementAllowed &&
      Boolean(viewer.userId || viewer.visitorKey) &&
      (!viewer.userId || (await this.mayMeasure(viewer.userId)))
    );
  }

  // Called by the trusted delivery builder with a stable server-generated ID.
  // This method must not become a route accepting client-authored delivery metadata.
  async issue(viewer: DistributionViewer, delivery: Delivery) {
    if (!(await this.permitted(viewer))) return null;
    const candidate = await this.lookup(delivery);
    if (!candidate) return null;
    if (
      delivery.expectedMediaUrl !== undefined &&
      exposureVideoKey({ ...candidate, mediaUrl: delivery.expectedMediaUrl }) !==
        exposureVideoKey(candidate)
    )
      return null;
    const contextKey = exposureContextKey(
      delivery.surface,
      candidate.kind === "presentation" ? "" : candidate.communitySlug,
    );
    const assetId = videoAssetIdFromReference(candidate.mediaUrl);
    const asset = assetId
      ? await this.db.video_asset.findUnique({
          where: { id: assetId },
          select: { duration_seconds: true },
        })
      : null;
    const status = await this.exposures.record(
      viewer,
      {
        id: delivery.id,
        professionalId: candidate.professionalId,
        videoKey: exposureVideoKey(candidate),
        contextKey,
        issuedAt: delivery.issuedAt,
        durationMs: trustedVideoDurationMs(asset?.duration_seconds),
      },
      [],
    );
    if ((status === "created" || status === "unchanged") && !delivery.deferMeasurement) {
      recordMeasurementDelivery(this.db, {
        exposureId: delivery.id,
        videoAssetId: assetId,
        communitySlug: candidate.kind === "presentation" ? null : candidate.communitySlug,
        surface: delivery.surface,
        reason: "catalog_delivery",
      });
    }
    return status === "created" || status === "unchanged" ? { exposureId: delivery.id } : null;
  }

  // Resolve an issued delivery, never a client-authored video/professional pair.
  async currentExposure(viewer: DistributionViewer, exposureId: string) {
    if (!(await this.permitted(viewer))) return null;
    if (viewer.userId) {
      if (
        !(await this.db.user.findFirst({
          where: { id: viewer.userId, active: true, deleted: false },
          select: { id: true },
        }))
      )
        return null;
    } else if (
      viewer.visitorKey &&
      (await this.db.distribution_visitor_claim.findUnique({
        where: { visitor_key: `v:${viewer.visitorKey}` },
      }))
    )
      return null;
    const row = await this.db.distribution_video_exposure.findFirst({
      where: {
        id: exposureId,
        activation_id: this.activationId,
        visitor_key: viewer.userId ? `u:${viewer.userId}` : `v:${viewer.visitorKey}`,
      },
      include: { activation: { select: { activated_at: true } } },
    });
    if (
      !row ||
      row.professional_id === viewer.userId ||
      row.issued_at < row.activation.activated_at ||
      !isExposureWritable(row.issued_at, this.now())
    )
      return null;
    const locator = exposureVideoLocator(row.video_key, row.professional_id);
    if (!locator) return null;
    const candidate = await this.lookup(locator);
    if (!candidate || exposureVideoKey(candidate) !== row.video_key) return null;
    const surface = row.context_key.split(":", 1)[0];
    const currentContext = exposureContextKey(
      surface,
      candidate.kind === "presentation" ? "" : candidate.communitySlug,
    );
    if (row.context_key !== currentContext) return null;
    return row;
  }

  async heartbeat(viewer: DistributionViewer, body: unknown) {
    if (!(await this.permitted(viewer))) return "not-permitted" as const;
    const parsed = exposureHeartbeatSchema.safeParse(body);
    if (!parsed.success) return "invalid" as const;
    const row = await this.currentExposure(viewer, parsed.data.exposureId);
    if (!row) return "unavailable" as const;
    const elapsed = this.now().getTime() - row.issued_at.getTime();
    if (elapsed < 0 || parsed.data.intervals.some((interval) => interval.endMs > elapsed))
      return "invalid" as const;
    try {
      measuredRetention(parsed.data.intervals, row.duration_ms);
    } catch {
      return "invalid" as const;
    }
    return this.exposures.record(
      viewer,
      {
        id: row.id,
        professionalId: row.professional_id,
        videoKey: row.video_key,
        contextKey: row.context_key,
        issuedAt: row.issued_at,
        durationMs: row.duration_ms,
      },
      parsed.data.intervals,
    );
  }

  async finish(viewer: DistributionViewer, exposureId: string, playbackReliable?: boolean) {
    const row = await this.currentExposure(viewer, exposureId);
    return row ? this.exposures.finish(viewer, row.id, playbackReliable) : false;
  }
}
