import type { PrismaClient } from "@/external/generated/prisma/client";
import { DistributionBatchInterest } from "./batch-interest-service";
import { type BatchMember, PROFESSIONALS_PER_BATCH, type PreviousMember } from "./batch-policy";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { exposureVideoKey } from "./exposure-video-identity";
import {
  type DistributionFeedBatch,
  type FeedBatchInput,
  feedCandidateKey,
} from "./feed-batch-service";
import {
  DistributionFeedCandidatesRepository,
  type FeedCandidate,
} from "./feed-candidates-repository";
import {
  createConversionRankedFeedBatch,
  type FeedRankingContext,
} from "./feed-conversion-ranking";
import { DistributionVideoMemory } from "./video-memory-repository";

export type ObservedFeedMember = Pick<
  BatchMember,
  "professionalId" | "videoId" | "interestedBatches" | "weakBatches"
> & {
  candidate: FeedCandidate;
  exposureId: string;
  // Trusted observation lifecycle, never accepted as public client progress.
  closed: boolean;
};

export type ObservedFeedBatchInput = Omit<FeedBatchInput, "previous"> & {
  previous: readonly ObservedFeedMember[];
  restart?: boolean;
  retireLoadedVideos?: boolean;
};

export class DistributionObservedFeedBatch {
  constructor(
    private readonly batch: DistributionFeedBatch,
    private readonly interest: DistributionBatchInterest,
    private readonly catalog: DistributionFeedCandidatesRepository,
    private readonly memory?: DistributionVideoMemory,
  ) {}

  async retired(viewer: DistributionViewer, members: readonly ObservedFeedMember[], since?: Date) {
    const retired = new Set<string>();
    if (!since || !this.memory || !members.length) return retired;
    const memory = await this.memory.read(
      viewer,
      members.map((m) => exposureVideoKey(m.candidate)),
      since,
    );
    if (!memory.permitted) return retired;
    const evidence = await this.interest.read(
      viewer,
      members.map((m) => m.exposureId),
    );
    for (const member of members) {
      const key = exposureVideoKey(member.candidate);
      const row = evidence.get(member.exposureId);
      // Original positive evidence wins; aggregate memory never invents interest.
      if (
        row &&
        row.professionalId === member.professionalId &&
        row.videoKey === key &&
        !row.interested &&
        !member.closed &&
        memory.recentVideoKeys.has(key)
      )
        retired.add(member.exposureId);
    }
    return retired;
  }

  async next(viewer: DistributionViewer, input: ObservedFeedBatchInput) {
    if (
      input.previous.length > PROFESSIONALS_PER_BATCH ||
      new Set(input.previous.map((member) => member.professionalId)).size !==
        input.previous.length ||
      input.previous.some(
        (member) =>
          member.professionalId !== member.candidate.professionalId ||
          member.videoId !== feedCandidateKey(member.candidate) ||
          typeof member.closed !== "boolean",
      )
    )
      throw new Error("Invalid observed feed batch");
    const evidence = await this.interest.read(
      viewer,
      input.previous.map((member) => member.exposureId),
      true,
    );
    const previous: PreviousMember[] = [];
    const retired =
      input.retireLoadedVideos && !input.restart
        ? await this.retired(viewer, input.previous, input.flowStartedAt)
        : new Set<string>();
    const seenVideoIds = new Set(input.seenVideoIds);
    const skippedVideoIds = new Set(input.skippedVideoIds);
    for (const member of input.previous) {
      const row = evidence.get(member.exposureId);
      const expectedKey = exposureVideoKey(member.candidate);
      if (row && (row.professionalId !== member.professionalId || row.videoKey !== expectedKey))
        throw new Error("Mismatched observed feed delivery");
      let signal: PreviousMember["signal"] = "pending";
      if (row?.interested || row?.relatedInterest) signal = "interested";
      else if (row && member.closed && row.retentionInterest === false) signal = "not_interested";
      else if (row && member.closed) signal = "unavailable";
      else if (!row) {
        const current = await this.catalog.lookup(member.candidate);
        if (!current || exposureVideoKey(current) !== expectedKey) signal = "unavailable";
      }
      if (input.restart && signal === "pending") signal = "unavailable";
      const neutralRetirement = signal === "pending" && retired.has(member.exposureId);
      if (neutralRetirement) {
        signal = "unavailable";
        skippedVideoIds.add(member.videoId);
        if (member.interestedBatches === 0) continue;
      }
      // Unobserved newcomers return to the queue, rather than being excluded as
      // previous members who failed to generate interest.
      if (
        input.restart &&
        ((signal === "unavailable" && member.interestedBatches === 0) ||
          (signal === "not_interested" &&
            (member.interestedBatches === 0 || member.weakBatches > 0)))
      )
        continue;
      previous.push({
        professionalId: member.professionalId,
        interestedBatches: member.interestedBatches,
        weakBatches: member.weakBatches,
        signal,
      });
      if (!input.restart && row?.qualified) seenVideoIds.add(member.videoId);
      // Selection exclusion only: this does not write a skip or qualified exposure.
      if (!input.restart && row && (member.closed || row.interested || row.relatedInterest))
        skippedVideoIds.add(member.videoId);
    }
    return this.batch.next(viewer, { ...input, previous, seenVideoIds, skippedVideoIds });
  }
}

// Internal bridge only; public callers still need persisted, validated batch state.
export function createObservedFeedBatch(
  db: PrismaClient,
  context: FeedRankingContext,
  activationId = "global-v1",
) {
  return new DistributionObservedFeedBatch(
    createConversionRankedFeedBatch(db, context, activationId),
    new DistributionBatchInterest(db, activationId),
    new DistributionFeedCandidatesRepository(db),
    new DistributionVideoMemory(db, activationId),
  );
}
