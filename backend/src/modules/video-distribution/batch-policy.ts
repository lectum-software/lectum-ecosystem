export const PROFESSIONALS_PER_BATCH = 5;
export const MAX_LAUNCH_SLOTS = 1;
export const OTHER_POSTS_BEFORE_REPEAT = 5;

export type DistributionVideo = {
  id: string;
  kind: "response" | "original" | "presentation";
  postId: string | null;
  available: boolean;
  relevant: boolean;
  communitySlug?: string;
  // Prior visits only. Current-flow delivery exclusions remain separate.
  history?: "unseen" | "skipped" | "seen";
};

export type DistributionProfessional = {
  id: string;
  eligible: boolean;
  initialPriority: boolean;
  // Already ranked for context using the separately versioned video policy.
  videos: readonly DistributionVideo[];
};

export type BatchMember = {
  professionalId: string;
  videoId: string;
  postId: string | null;
  kind: DistributionVideo["kind"];
  interestedBatches: number;
  weakBatches: number;
  reason: "continuation" | "presentation" | "queue" | "launch";
};

export type PreviousMember = {
  professionalId: string;
  interestedBatches: number;
  weakBatches: number;
  // A missing observation is not a negative observation.
  signal: "interested" | "not_interested" | "pending" | "unavailable";
};

export type BatchInput = {
  // Global queue order after server-side eligibility/context validation.
  professionals: readonly DistributionProfessional[];
  previous: readonly PreviousMember[];
  seenVideoIds: ReadonlySet<string>;
  skippedVideoIds: ReadonlySet<string>;
  hiddenProfessionalIds: ReadonlySet<string>;
  hiddenCommunitySlugs?: ReadonlySet<string>;
  contactedProfessionalIds: ReadonlySet<string>;
  // Chronological post IDs from the continuous feed, excluding presentation items.
  recentPostIds: readonly string[];
  // At most one reserved new slot; ordinary queue eligibility remains independent.
  launchSlots?: number;
  // Trusted explicit choices; empty preserves the ordinary queue.
  preferredCommunitySlugs?: readonly string[];
  // Server-derived positive evidence, separate from explicit choices.
  learnedCommunitySlugs?: readonly string[];
  afterPreferredCommunitySlug?: string;
  // Server-only selector, invoked after eligibility, theme and history filtering.
  selectVideo?: (
    professionalId: string,
    videos: readonly DistributionVideo[],
    slot: number,
  ) => string;
};

export type BatchResult =
  | { status: "pending"; members: [] }
  | { status: "ready"; members: BatchMember[] };

function progress(member: PreviousMember) {
  if (member.signal === "unavailable") {
    return member.interestedBatches > 0
      ? { interestedBatches: member.interestedBatches, weakBatches: member.weakBatches }
      : null;
  }
  if (member.signal === "interested") {
    return { interestedBatches: member.interestedBatches + 1, weakBatches: 0 };
  }
  if (member.interestedBatches > 0 && member.weakBatches === 0) {
    return { interestedBatches: member.interestedBatches, weakBatches: 1 };
  }
  return null;
}

function availableVideos(
  professional: DistributionProfessional,
  interestedBatches: number,
  excludedVideos: ReadonlySet<string>,
  posts: readonly string[],
) {
  return professional.videos.filter((video) => {
    if (!video.available || !video.relevant || excludedVideos.has(video.id)) return false;
    if (video.kind === "presentation") return video.postId === null && interestedBatches >= 2;
    if (!video.postId) return false;
    const lastIndex = posts.lastIndexOf(video.postId);
    return lastIndex < 0 || posts.length - lastIndex - 1 >= OTHER_POSTS_BEFORE_REPEAT;
  });
}

export function selectNextBatch(input: BatchInput): BatchResult {
  const launchSlots = input.launchSlots ?? MAX_LAUNCH_SLOTS;
  if (!Number.isInteger(launchSlots) || launchSlots < 0 || launchSlots > MAX_LAUNCH_SLOTS) {
    throw new Error("invalid_launch_reserve");
  }
  for (const member of input.previous) {
    if (
      !Number.isSafeInteger(member.interestedBatches) ||
      member.interestedBatches < 0 ||
      !Number.isSafeInteger(member.weakBatches) ||
      member.weakBatches < 0
    ) {
      throw new Error("invalid_batch_progress");
    }
  }
  const excluded = (id: string) =>
    input.hiddenProfessionalIds.has(id) || input.contactedProfessionalIds.has(id);
  const professionals = new Map<string, DistributionProfessional>();
  for (const professional of input.professionals) {
    if (
      !professionals.has(professional.id) &&
      professional.eligible &&
      !excluded(professional.id)
    ) {
      professionals.set(professional.id, {
        ...professional,
        videos: professional.videos.filter(
          (video) => !video.communitySlug || !input.hiddenCommunitySlugs?.has(video.communitySlug),
        ),
      });
    }
  }
  const consumedVideos = new Set([...input.seenVideoIds, ...input.skippedVideoIds]);
  if (
    input.previous.some((member) => {
      const professional = professionals.get(member.professionalId);
      // Only wait if a positive observation could actually retain this member.
      return (
        member.signal === "pending" &&
        professional &&
        availableVideos(
          professional,
          member.interestedBatches + 1,
          consumedVideos,
          input.recentPostIds,
        ).length > 0
      );
    })
  ) {
    return { status: "pending", members: [] };
  }
  const selected: BatchMember[] = [];
  const selectedProfessionals = new Set<string>();
  const selectedVideos = new Set<string>([...input.seenVideoIds, ...input.skippedVideoIds]);
  const posts = [...input.recentPostIds];
  const previousIds = new Set(input.previous.map((member) => member.professionalId));
  let historyTier: NonNullable<DistributionVideo["history"]> = "unseen";

  const append = (
    professional: DistributionProfessional,
    state: { interestedBatches: number; weakBatches: number },
    reason: BatchMember["reason"],
    communitySlug?: string,
  ): boolean => {
    if (selected.length >= PROFESSIONALS_PER_BATCH || selectedProfessionals.has(professional.id)) {
      return false;
    }
    const ready = availableVideos(
      professional,
      state.interestedBatches,
      selectedVideos,
      posts,
    ).filter(
      (video) =>
        (video.history ?? "unseen") === historyTier &&
        (!communitySlug || video.communitySlug === communitySlug),
    );
    const presentation =
      state.interestedBatches >= 2
        ? ready.find((video) => video.kind === "presentation")
        : undefined;
    const responses = ready.filter((item) => item.kind !== "presentation");
    const selectedId =
      !presentation && responses.length && input.selectVideo
        ? input.selectVideo(professional.id, responses, selected.length + 1)
        : undefined;
    if (selectedId !== undefined && !responses.some((video) => video.id === selectedId))
      throw new Error("Invalid selected feed video");
    const video =
      presentation ??
      (selectedId !== undefined
        ? responses.find((video) => video.id === selectedId)
        : responses[0]);
    if (!video) return false;
    selected.push({
      professionalId: professional.id,
      videoId: video.id,
      postId: video.postId,
      kind: video.kind,
      ...state,
      reason: presentation ? "presentation" : reason,
    });
    selectedProfessionals.add(professional.id);
    selectedVideos.add(video.id);
    if (video.postId) posts.push(video.postId);
    return true;
  };

  const newcomers = [...professionals.values()].filter(
    (professional) => !previousIds.has(professional.id),
  );
  const fresh = { interestedBatches: 0, weakBatches: 0 };
  let launchAssigned = 0;
  let learnedAssigned = false;
  const themes = [...new Set(input.preferredCommunitySlugs ?? [])].filter(Boolean);
  const learnedThemes = [...new Set(input.learnedCommunitySlugs ?? [])].filter(
    (slug) => slug && !themes.includes(slug) && !input.hiddenCommunitySlugs?.has(slug),
  );
  let themeCursor =
    (themes.indexOf(input.afterPreferredCommunitySlug ?? "") + 1) % (themes.length || 1);
  for (const tier of ["unseen", "skipped", "seen"] as const) {
    historyTier = tier;
    // History changes order, never catalog eligibility or the global queue.
    for (const member of input.previous) {
      if (member.signal === "pending") continue;
      const professional = professionals.get(member.professionalId);
      const state = progress(member);
      if (professional && state) append(professional, state, "continuation");
    }
    if (!learnedAssigned && selected.length < PROFESSIONALS_PER_BATCH) {
      for (const theme of learnedThemes) {
        if (launchAssigned < launchSlots) {
          for (const professional of newcomers) {
            if (professional.initialPriority && append(professional, fresh, "launch", theme)) {
              launchAssigned += 1;
              learnedAssigned = true;
              break;
            }
          }
        }
        if (!learnedAssigned) {
          for (const professional of newcomers) {
            if (append(professional, fresh, "queue", theme)) {
              learnedAssigned = true;
              break;
            }
          }
        }
        if (learnedAssigned) break;
      }
    }
    while (themes.length && selected.length < PROFESSIONALS_PER_BATCH) {
      let assigned = false;
      for (let offset = 0; offset < themes.length; offset += 1) {
        const index = (themeCursor + offset) % themes.length;
        const theme = themes[index];
        if (launchAssigned < launchSlots) {
          for (const professional of newcomers) {
            if (professional.initialPriority && append(professional, fresh, "launch", theme)) {
              launchAssigned += 1;
              assigned = true;
              break;
            }
          }
        }
        if (!assigned) {
          for (const professional of newcomers) {
            if (append(professional, fresh, "queue", theme)) {
              assigned = true;
              break;
            }
          }
        }
        if (assigned) {
          themeCursor = (index + 1) % themes.length;
          break;
        }
      }
      if (!assigned) break;
    }
    // Only after preferred themes cannot fill another slot, use the remaining queue.
    for (const professional of newcomers) {
      if (launchAssigned >= launchSlots || selected.length >= PROFESSIONALS_PER_BATCH) break;
      if (professional.initialPriority && append(professional, fresh, "launch"))
        launchAssigned += 1;
    }
    for (const professional of newcomers) {
      if (selected.length >= PROFESSIONALS_PER_BATCH) break;
      // The reserve grants priority, not exclusive eligibility. Launch members
      // can still qualify by their ordinary queue position without an extra slot.
      append(professional, fresh, "queue");
    }
  }
  return { status: "ready", members: selected };
}
