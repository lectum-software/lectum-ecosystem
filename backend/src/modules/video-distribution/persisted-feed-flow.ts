import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/external/generated/prisma/client";
import {
  ContactedProfessionalsRepository,
  type DistributionViewer,
} from "./contacted-professionals-repository";
import { ExplorationBudgetConflict } from "./exploration-budget-repository";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import type { FeedBatchSelection } from "./feed-batch-service";
import type { FeedRankingContext } from "./feed-conversion-ranking";
import { DistributionFeedProfessionalsRepository } from "./feed-professionals-repository";
import { DistributionFeedStateRepository, type FeedStateContext } from "./feed-state-repository";
import {
  createObservedFeedBatch,
  type DistributionObservedFeedBatch,
  type ObservedFeedMember,
} from "./observed-feed-batch-service";

type State = NonNullable<Awaited<ReturnType<DistributionFeedStateRepository["read"]>>>;
export type FeedFlowInput = {
  // Validated exclusions may narrow eligibility, never grant it.
  hiddenProfessionalIds: ReadonlySet<string>;
  hiddenCommunitySlugs?: ReadonlySet<string>;
  preferredCommunitySlugs?: readonly string[];
  allowPresentations?: boolean;
};
export type FeedFlowResult =
  | { status: "ready" | "exhausted"; state: State }
  | { status: "pending" | "disabled" | "conflict" | "unavailable" };

// Internal lifecycle only. HTTP delivery, navigation closure and paging remain separate.
export class DistributionPersistedFeedFlow {
  constructor(
    private readonly states: DistributionFeedStateRepository,
    private readonly batches: DistributionObservedFeedBatch,
    private readonly tracking: DistributionExposureTracking,
    private readonly contacts: ContactedProfessionalsRepository,
    private readonly professionals: DistributionFeedProfessionalsRepository,
    private readonly context: FeedStateContext,
  ) {
    this.context = { ...context };
  }

  private async select(
    viewer: DistributionViewer,
    input: FeedFlowInput,
    state?: State,
    restart = false,
  ) {
    return this.batches.next(viewer, {
      ...input,
      hiddenCommunitySlugs:
        this.context.surface === "home" ? input.hiddenCommunitySlugs : undefined,
      preferredCommunitySlugs:
        this.context.surface === "home" ? input.preferredCommunitySlugs : undefined,
      afterPreferredCommunitySlug: state?.members.at(-1)?.candidate.communitySlug,
      professionalIds: await this.professionals.list(this.context.communitySlug ?? undefined),
      communitySlug: this.context.communitySlug ?? undefined,
      previous: state?.members ?? [],
      restart,
      feedPositionOffset: restart ? 0 : (state?.history.deliveredVideoIds.length ?? 0),
      flowStartedAt: restart ? undefined : state?.startedAt,
      seenVideoIds: new Set(),
      // Delivered is not watched/skipped: this only avoids repetition in this flow.
      skippedVideoIds: new Set([
        ...(!restart ? (state?.history.deliveredVideoIds ?? []) : []),
        ...(!restart ? (state?.members.map((member) => member.videoId) ?? []) : []),
      ]),
      recentPostIds: restart ? [] : (state?.history.recentPostIds ?? []),
    });
  }

  private async issue(
    viewer: DistributionViewer,
    selection: Extract<FeedBatchSelection, { status: "ready" }>,
  ) {
    const members: ObservedFeedMember[] = [];
    for (const member of selection.members) {
      const issued = await this.tracking.issue(viewer, {
        ...member.candidate,
        id: randomUUID(),
        issuedAt: new Date(),
        expectedMediaUrl: member.candidate.mediaUrl,
        surface: this.context.surface,
      });
      if (!issued) return null;
      members.push({ ...member, ...issued, closed: false });
    }
    return members;
  }

  async start(
    viewer: DistributionViewer,
    input: FeedFlowInput,
    requestedId?: string,
    previousStateId?: string,
    selectionAttempt = 0,
  ): Promise<FeedFlowResult> {
    if (previousStateId && previousStateId === requestedId)
      throw new Error("Previous feed state must differ");
    if (!(await this.contacts.list(viewer, [])).permitted) return { status: "disabled" };
    if (requestedId && (await this.states.read(viewer, this.context, requestedId)))
      return this.current(viewer, requestedId, input);
    if (requestedId && (await this.states.isReserved(requestedId)))
      return this.current(viewer, requestedId, input);
    const previous = previousStateId
      ? await this.states.read(viewer, this.context, previousStateId)
      : await this.states.latest(viewer, this.context);
    const selection = await this.select(viewer, input, previous ?? undefined, Boolean(previous));
    if (selection.status !== "ready") return { status: selection.status };
    const members = await this.issue(viewer, selection);
    if (!members) return { status: "unavailable" };
    let state: State | null;
    try {
      state = await this.states.create(
        viewer,
        this.context,
        members,
        requestedId,
        previous ? { id: previous.id, revision: previous.revision } : undefined,
        selection.explorationChoices,
      );
    } catch (error) {
      if (!(error instanceof ExplorationBudgetConflict)) throw error;
      return selectionAttempt < 2
        ? this.start(viewer, input, requestedId, previousStateId, selectionAttempt + 1)
        : { status: "conflict" };
    }
    if (!state && requestedId) {
      if (await this.states.read(viewer, this.context, requestedId))
        return this.current(viewer, requestedId, input);
      if (previous) return { status: "conflict" };
    }
    return state
      ? { status: members.length ? "ready" : "exhausted", state }
      : { status: "disabled" };
  }

  async current(
    viewer: DistributionViewer,
    id: string,
    input: FeedFlowInput,
  ): Promise<FeedFlowResult> {
    const state = await this.states.read(viewer, this.context, id);
    if (!state) return { status: "disabled" };
    const contacts = await this.contacts.list(
      viewer,
      state.members.map((member) => member.professionalId),
    );
    if (!contacts.permitted) return { status: "disabled" };
    const eligible = new Set(
      await this.professionals.list(this.context.communitySlug ?? undefined),
    );
    const members: ObservedFeedMember[] = [];
    for (const member of state.members) {
      if (
        (member.candidate.kind === "presentation" && !input.allowPresentations) ||
        !eligible.has(member.professionalId) ||
        input.hiddenProfessionalIds.has(member.professionalId) ||
        (this.context.surface === "home" &&
          input.hiddenCommunitySlugs?.has(member.candidate.communitySlug)) ||
        contacts.professionalIds.has(member.professionalId)
      )
        continue;
      if (await this.tracking.currentExposure(viewer, member.exposureId)) members.push(member);
    }
    // Filtering does not spend a second chance or commit another batch.
    return { status: members.length ? "ready" : "exhausted", state: { ...state, members } };
  }

  async advance(
    viewer: DistributionViewer,
    id: string,
    expectedRevision: number,
    input: FeedFlowInput,
    selectionAttempt = 0,
  ): Promise<FeedFlowResult> {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
      throw new Error("Invalid feed revision");
    const before = await this.states.read(viewer, this.context, id);
    if (!before) return { status: "disabled" };
    if (before.revision !== expectedRevision) return { status: "conflict" };
    const selection = await this.select(viewer, input, before);
    if (selection.status !== "ready") return { status: selection.status };
    if (!selection.members.length && !before.members.length)
      return { status: "exhausted", state: before };
    const members = await this.issue(viewer, selection);
    if (!members) return { status: "unavailable" };
    let state: State | null;
    try {
      state = await this.states.replace(
        viewer,
        this.context,
        id,
        expectedRevision,
        members,
        selection.explorationChoices,
      );
    } catch (error) {
      if (!(error instanceof ExplorationBudgetConflict)) throw error;
      return selectionAttempt < 2
        ? this.advance(viewer, id, expectedRevision, input, selectionAttempt + 1)
        : { status: "conflict" };
    }
    // A losing request never returns its unused exposure IDs to the browser.
    return state
      ? { status: members.length ? "ready" : "exhausted", state }
      : { status: "conflict" };
  }
}

export function createPersistedFeedFlow(
  db: PrismaClient,
  context: FeedStateContext,
  ranking: Omit<FeedRankingContext, "surface">,
  activationId = "global-v1",
) {
  return new DistributionPersistedFeedFlow(
    new DistributionFeedStateRepository(db, activationId),
    createObservedFeedBatch(db, { ...ranking, surface: context.surface }, activationId),
    new DistributionExposureTracking(db, activationId),
    new ContactedProfessionalsRepository(db, activationId),
    new DistributionFeedProfessionalsRepository(db, activationId),
    context,
  );
}
