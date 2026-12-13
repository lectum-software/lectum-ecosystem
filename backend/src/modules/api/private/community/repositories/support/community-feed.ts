import type { Prisma } from "@/external/generated/prisma/client";
import {
  activeProfessionalEntitlementWhere,
  verifiedProfessionalProfileWhere,
} from "@/utils/subscription-entitlement";
import type { CommunityPostSortMetricsDTO } from "../../DTOs/ICommunityDTO";

import { featuredPostScore } from "./community-featured";

export const DEFAULT_LIMIT = 20;

export const MAX_LIMIT = 50;

export const DEFAULT_TOP_MENTORS_LIMIT = 5;

export const MAX_TOP_MENTORS_LIMIT = 10;

export const TOP_MENTOR_UPVOTE_WEIGHT = 4;

export const TOP_MENTOR_DOWNVOTE_WEIGHT = 0;

export const TOP_MENTOR_COMMENT_WEIGHT = 3;

export const TOP_MENTOR_SHARE_WEIGHT = 3;

export const TOP_MENTOR_SAVE_WEIGHT = 2;

export const TOP_MENTOR_COMMUNITY_WHATSAPP_WEIGHT = 3;

export const TOP_MENTOR_POST_WEIGHT = 1;

export const TOP_MENTOR_REPLY_WEIGHT = 3;

export const TOP_MENTOR_REPLY_COVERAGE_WEIGHT = 10;

export const TOP_MENTOR_VIDEO_REPLY_WEIGHT = 4;

export const TOP_MENTOR_ACTIVE_DAY_WEIGHT = 1;

export const TOP_MENTOR_REMOVED_POST_PENALTY_STEP = 30;

export const COMMUNITY_OPPORTUNITIES_WINDOW_DAYS = 90;

export const COMMUNITY_OPPORTUNITY_RECENT_ACTIVITY_DAYS = 14;

export const COMMUNITY_OPPORTUNITY_FRESHNESS_WEIGHT = 40;

export const COMMUNITY_OPPORTUNITY_UNIQUE_PATIENT_WEIGHT = 12;

export const COMMUNITY_OPPORTUNITY_UNIQUE_PATIENT_CAP = 5;

export const COMMUNITY_OPPORTUNITY_REPEAT_COMMENT_WEIGHT = 4;

export const COMMUNITY_OPPORTUNITY_REPEAT_COMMENT_CAP = 16;

export const COMMUNITY_OPPORTUNITY_RECENT_ACTIVITY_WEIGHT = 20;

export const COMMUNITY_OPPORTUNITY_PROFESSIONAL_REPLY_PENALTY = 35;

export const COMMUNITY_OPPORTUNITY_PROFESSIONAL_REPLY_CAP = 4;

const DAY_IN_MS = 86_400_000;

export const communitySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  category: true,
  members_count: true,
  avatar_url: true,
  visual_primary_color: true,
  visual_primary_dark_color: true,
  visual_soft_color: true,
  visual_text_color: true,
  visual_gradient_color: true,
  createdAt: true,
} satisfies Prisma.communitySelect;

export const communityRuleSelect = {
  description: true,
  id: true,
  position: true,
  title: true,
} satisfies Prisma.community_ruleSelect;

export const professionalProfileSelect = {
  crp_registration_date: true,
  show_experience_tag: true,
  updatedAt: true,
  deleted: true,
  professional_first_name: true,
  professional_last_name: true,
  published: true,
  gender: true,
  crp: true,
  whatsapp: true,
  cfp_verified_at: true,
  crp_status: true,
  video_url: true,
  subscriptions: {
    where: activeProfessionalEntitlementWhere(),
    select: {
      id: true,
      source: true,
      createdAt: true,
      grant_started_at: true,
    },
  },
} satisfies Prisma.psychologist_profileSelect;

export const authorSelect = {
  active: true,
  id: true,
  deleted: true,
  name: true,
  avatar: true,
  role: true,
  psychologist_profile: {
    select: professionalProfileSelect,
  },
} satisfies Prisma.userSelect;

export const topMentorUserSelect = {
  id: true,
  name: true,
  avatar: true,
  psychologist_profile: {
    select: {
      headline: true,
      gender: true,
      professional_first_name: true,
      professional_last_name: true,
      whatsapp: true,
      cfp_verified_at: true,
      crp_status: true,
      crp: true,
      rating_avg: true,
      rating_count: true,
      subscriptions: {
        where: activeProfessionalEntitlementWhere(),
        select: {
          id: true,
          source: true,
        },
      },
    },
  },
} satisfies Prisma.userSelect;

export const postSelect = {
  editorial_name: true,
  editorial_avatar: true,
  id: true,
  title: true,
  content: true,
  media_url: true,
  media_type: true,
  thumbnail_url: true,
  media_items: {
    where: {
      deleted: false,
    },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      media_url: true,
      media_type: true,
      thumbnail_url: true,
      position: true,
    },
  },
  anonymous: true,
  status: true,
  upvotes_count: true,
  downvotes_count: true,
  replies_count: true,
  saves_count: true,
  createdAt: true,
  edited_at: true,
  community: {
    select: communitySelect,
  },
  author: {
    select: authorSelect,
  },
  replies: {
    where: {
      deleted: false,
      parent_reply_id: null,
      author: {
        active: true,
        deleted: false,
        role: "psicologo",
        psychologist_profile: {
          is: {
            deleted: false,
            ...verifiedProfessionalProfileWhere(),
          },
        },
      },
    },
    orderBy: [{ upvotes_count: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      title: true,
      content: true,
      media_url: true,
      media_type: true,
      thumbnail_url: true,
      upvotes_count: true,
      downvotes_count: true,
      createdAt: true,
      edited_at: true,
      parent_reply_id: true,
      parent_reply: {
        select: {
          content: true,
        },
      },
      author: {
        select: authorSelect,
      },
    },
  },
} satisfies Prisma.community_postSelect;

export type PostResult = Prisma.community_postGetPayload<{ select: typeof postSelect }>;

export type AuthorResult = PostResult["author"];

export type ProfessionalReplyResult = PostResult["replies"][number];

export type TopMentorUserResult = Prisma.userGetPayload<{ select: typeof topMentorUserSelect }>;

export type CommunityRuleResult = Prisma.community_ruleGetPayload<{
  select: typeof communityRuleSelect;
}>;

export type CurrentVote = 1 | -1 | null;

export type CommunitySortPeriodKey = keyof CommunityPostSortMetricsDTO["comments"];

export type CommunityPostSortValue = "opportunities" | "featured" | "new" | "commented" | "voted";

export type GeneralFeedQueueItem = {
  communityHotScore: number;
  communityId: string;
  communitySizeWeight: number;
  post: PostResult;
};

export const COMMUNITY_SORT_PERIOD_KEYS: CommunitySortPeriodKey[] = [
  "week",
  "month",
  "year",
  "all",
];

export const GENERAL_FEED_INITIAL_POOL_SIZE_PER_COMMUNITY = 5;

export const GENERAL_FEED_REFILL_SIZE_PER_COMMUNITY = 3;

export const GENERAL_FEED_REFILL_THRESHOLD_PER_COMMUNITY = 1;

export const GENERAL_FEED_RECENT_WINDOW_HOURS = 7 * 24;

export const normalizePagination = (query: { page?: number; limit?: number }) => {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number(query.limit || DEFAULT_LIMIT)));

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

export const emptyCommunitySortPeriodMetrics = (): CommunityPostSortMetricsDTO["comments"] => ({
  week: 0,
  month: 0,
  year: 0,
  all: 0,
});

export const emptyCommunityPostSortMetrics = (): CommunityPostSortMetricsDTO => ({
  comments: emptyCommunitySortPeriodMetrics(),
  upvotes: emptyCommunitySortPeriodMetrics(),
  patient_comments_count: 0,
  unique_patient_commenters_count: 0,
  latest_patient_comment_at: null,
  psychologist_replies_count: 0,
  psychologist_video_replies_count: 0,
  top_mentor_replies_count: 0,
  shares_count: 0,
  penalty: 0,
});

export const resolveCommunitySortPeriodStarts = () => {
  const now = new Date();
  const week = new Date(now);
  const day = week.getDay();
  const diffToMonday = day === 0 ? 6 : day - 1;
  week.setDate(week.getDate() - diffToMonday);
  week.setHours(0, 0, 0, 0);

  const month = new Date(now);
  month.setDate(1);
  month.setHours(0, 0, 0, 0);

  const year = new Date(now);
  year.setMonth(0, 1);
  year.setHours(0, 0, 0, 0);

  return {
    week: week.getTime(),
    month: month.getTime(),
    year: year.getTime(),
    all: null,
  } satisfies Record<CommunitySortPeriodKey, number | null>;
};

export const incrementCommunitySortPeriodMetrics = (
  metrics: CommunityPostSortMetricsDTO["comments"],
  createdAt: Date,
  periodStarts: ReturnType<typeof resolveCommunitySortPeriodStarts>,
  amount = 1,
) => {
  const createdAtTime = createdAt.getTime();

  for (const period of COMMUNITY_SORT_PERIOD_KEYS) {
    const periodStart = periodStarts[period];

    if (!periodStart || createdAtTime >= periodStart) {
      metrics[period] += amount;
    }
  }
};

export const normalizeCommunityPostSort = (value?: string | null): CommunityPostSortValue => {
  if (value === "opportunities" || value === "new" || value === "commented" || value === "voted")
    return value;

  return "featured";
};

export const normalizeCommunityPostSortPeriod = (value?: string | null): CommunitySortPeriodKey => {
  if (value === "month" || value === "year" || value === "all") return value;

  return "week";
};

export const resolveCommunityOpportunitiesStartDate = () => {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - COMMUNITY_OPPORTUNITIES_WINDOW_DAYS);

  return startDate;
};

export const compareCommunityPostDates = (a: PostResult, b: PostResult) => {
  const dateDiff = b.createdAt.getTime() - a.createdAt.getTime();
  if (dateDiff !== 0) return dateDiff;

  return b.id.localeCompare(a.id);
};

export const communityPostMetrics = (
  postId: string,
  metricsByPostId: Map<string, CommunityPostSortMetricsDTO>,
) => metricsByPostId.get(postId) ?? emptyCommunityPostSortMetrics();

export const communityVoteRankingScore = ({
  upvotes_count,
}: Pick<PostResult, "downvotes_count" | "upvotes_count">) => upvotes_count;

export const professionalReplyVoteRankingScore = ({
  upvotes_count,
}: Pick<ProfessionalReplyResult, "downvotes_count" | "upvotes_count">) => upvotes_count;

export const communityPostFeaturedScore = (
  post: PostResult,
  metricsByPostId: Map<string, CommunityPostSortMetricsDTO>,
  now: number,
) => {
  return featuredPostScore(post, communityPostMetrics(post.id, metricsByPostId), now);
};

const linearRecencyScore = (
  createdAt: Date | null,
  windowDays: number,
  weight: number,
  now: number,
) => {
  if (!createdAt) return 0;

  const timestamp = createdAt.getTime();
  if (!Number.isFinite(timestamp)) return 0;

  const ageInDays = Math.max(0, (now - timestamp) / DAY_IN_MS);
  return Math.max(0, weight * (1 - ageInDays / windowDays));
};

export const communityOpportunityScore = (
  post: PostResult,
  metrics: CommunityPostSortMetricsDTO,
  now: number,
) => {
  const freshnessScore = linearRecencyScore(
    post.createdAt,
    COMMUNITY_OPPORTUNITIES_WINDOW_DAYS,
    COMMUNITY_OPPORTUNITY_FRESHNESS_WEIGHT,
    now,
  );
  const uniquePatientScore =
    Math.min(COMMUNITY_OPPORTUNITY_UNIQUE_PATIENT_CAP, metrics.unique_patient_commenters_count) *
    COMMUNITY_OPPORTUNITY_UNIQUE_PATIENT_WEIGHT;
  const repeatedPatientComments = Math.max(
    0,
    metrics.patient_comments_count - metrics.unique_patient_commenters_count,
  );
  const repeatCommentScore = Math.min(
    COMMUNITY_OPPORTUNITY_REPEAT_COMMENT_CAP,
    Math.log2(repeatedPatientComments + 1) * COMMUNITY_OPPORTUNITY_REPEAT_COMMENT_WEIGHT,
  );
  const recentActivityScore = linearRecencyScore(
    metrics.latest_patient_comment_at,
    COMMUNITY_OPPORTUNITY_RECENT_ACTIVITY_DAYS,
    COMMUNITY_OPPORTUNITY_RECENT_ACTIVITY_WEIGHT,
    now,
  );
  const professionalReplyPenalty =
    Math.min(
      COMMUNITY_OPPORTUNITY_PROFESSIONAL_REPLY_CAP,
      metrics.psychologist_video_replies_count,
    ) * COMMUNITY_OPPORTUNITY_PROFESSIONAL_REPLY_PENALTY;

  return (
    freshnessScore +
    uniquePatientScore +
    repeatCommentScore +
    recentActivityScore -
    professionalReplyPenalty
  );
};

export const sortCommunityPostResults = (
  items: PostResult[],
  sort: CommunityPostSortValue,
  period: CommunitySortPeriodKey,
  metricsByPostId: Map<string, CommunityPostSortMetricsDTO>,
) => {
  const opportunityStartTime =
    sort === "opportunities" ? resolveCommunityOpportunitiesStartDate().getTime() : null;
  const sortedItems = items.filter((item) => {
    if (item.status === "removido") return false;

    if (opportunityStartTime) {
      return item.author.role !== "psicologo" && item.createdAt.getTime() >= opportunityStartTime;
    }

    return true;
  });

  if (sort === "new") {
    return sortedItems.sort(compareCommunityPostDates);
  }

  if (sort === "opportunities") {
    const now = Date.now();

    return sortedItems.sort((a, b) => {
      const aMetrics = communityPostMetrics(a.id, metricsByPostId);
      const bMetrics = communityPostMetrics(b.id, metricsByPostId);
      const videoCoverageDiff =
        Number(aMetrics.psychologist_video_replies_count > 0) -
        Number(bMetrics.psychologist_video_replies_count > 0);
      if (videoCoverageDiff !== 0) return videoCoverageDiff;

      if (aMetrics.psychologist_video_replies_count === 0) {
        const repliesDiff = aMetrics.comments.all - bMetrics.comments.all;
        if (repliesDiff !== 0) return repliesDiff;
      } else {
        const videosDiff =
          aMetrics.psychologist_video_replies_count - bMetrics.psychologist_video_replies_count;
        if (videosDiff !== 0) return videosDiff;

        const repliesDiff =
          aMetrics.psychologist_replies_count - bMetrics.psychologist_replies_count;
        if (repliesDiff !== 0) return repliesDiff;
      }

      const scoreDiff =
        communityOpportunityScore(b, bMetrics, now) - communityOpportunityScore(a, aMetrics, now);
      if (scoreDiff !== 0) return scoreDiff;

      const professionalRepliesDiff =
        aMetrics.psychologist_video_replies_count - bMetrics.psychologist_video_replies_count;
      if (professionalRepliesDiff !== 0) return professionalRepliesDiff;

      const uniquePatientDiff =
        bMetrics.unique_patient_commenters_count - aMetrics.unique_patient_commenters_count;
      if (uniquePatientDiff !== 0) return uniquePatientDiff;

      return compareCommunityPostDates(a, b);
    });
  }

  if (sort === "commented" || sort === "voted") {
    const primaryMetric = sort === "commented" ? "comments" : "upvotes";
    const secondaryMetric = sort === "commented" ? "upvotes" : "comments";

    return sortedItems.sort((a, b) => {
      const aMetrics = communityPostMetrics(a.id, metricsByPostId);
      const bMetrics = communityPostMetrics(b.id, metricsByPostId);
      const primaryDiff = bMetrics[primaryMetric][period] - aMetrics[primaryMetric][period];
      if (primaryDiff !== 0) return primaryDiff;

      const secondaryDiff = bMetrics[secondaryMetric][period] - aMetrics[secondaryMetric][period];
      if (secondaryDiff !== 0) return secondaryDiff;

      const voteScoreDiff = communityVoteRankingScore(b) - communityVoteRankingScore(a);
      if (voteScoreDiff !== 0) return voteScoreDiff;

      return compareCommunityPostDates(a, b);
    });
  }

  const now = Date.now();

  return sortedItems.sort((a, b) => {
    const scoreDiff =
      communityPostFeaturedScore(b, metricsByPostId, now) -
      communityPostFeaturedScore(a, metricsByPostId, now);
    if (scoreDiff !== 0) return scoreDiff;

    return compareCommunityPostDates(a, b);
  });
};

export const clamp = (min: number, max: number, value: number) => {
  return Math.min(max, Math.max(min, value));
};

export const generalFeedDiversityWeight = (
  communityId: string,
  recentCommunityHistory: string[],
) => {
  const previousCommunityId = recentCommunityHistory[recentCommunityHistory.length - 1];
  if (previousCommunityId === communityId) return 0.35;

  const lastThreeCommunityIds = recentCommunityHistory.slice(-3);
  if (lastThreeCommunityIds.includes(communityId)) return 0.7;

  return 1;
};

export const generalFeedCandidateScore = (
  item: GeneralFeedQueueItem,
  recentCommunityHistory: string[],
) => {
  return (
    item.communityHotScore *
    item.communitySizeWeight *
    generalFeedDiversityWeight(item.communityId, recentCommunityHistory)
  );
};

export const buildGeneralFeedCommunitySizeWeights = (items: PostResult[], now: number) => {
  const recentCountsByCommunityId = new Map<string, number>();

  for (const item of items) {
    const communityId = item.community.id;
    const hoursSincePublication = Math.max(0, (now - item.createdAt.getTime()) / 3_600_000);
    const increment = hoursSincePublication <= GENERAL_FEED_RECENT_WINDOW_HOURS ? 1 : 0;

    recentCountsByCommunityId.set(
      communityId,
      (recentCountsByCommunityId.get(communityId) ?? 0) + increment,
    );
  }

  const communityIds = [...new Set(items.map((item) => item.community.id))];
  const normalizedRecentCounts = communityIds.map((communityId) =>
    Math.max(1, recentCountsByCommunityId.get(communityId) ?? 0),
  );
  const averageRecentCount =
    normalizedRecentCounts.length > 0
      ? normalizedRecentCounts.reduce((total, value) => total + value, 0) /
        normalizedRecentCounts.length
      : 1;

  return new Map(
    communityIds.map((communityId) => {
      const recentCount = Math.max(1, recentCountsByCommunityId.get(communityId) ?? 0);
      const weight = clamp(0.75, 1.15, 1 / Math.sqrt(recentCount / averageRecentCount));

      return [communityId, weight];
    }),
  );
};

export const sortGeneralFeedPostResults = (
  items: PostResult[],
  metricsByPostId: Map<string, CommunityPostSortMetricsDTO>,
  now = Date.now(),
  variationWeight: (id: string) => number = () => 1,
) => {
  const communitySizeWeights = buildGeneralFeedCommunitySizeWeights(items, now);
  const queuesByCommunityId = new Map<string, GeneralFeedQueueItem[]>();

  for (const post of items.filter((item) => item.status !== "removido")) {
    const communityId = post.community.id;
    const queue = queuesByCommunityId.get(communityId) ?? [];

    queue.push({
      communityHotScore:
        communityPostFeaturedScore(post, metricsByPostId, now) * variationWeight(post.id),
      communityId,
      communitySizeWeight: communitySizeWeights.get(communityId) ?? 1,
      post,
    });
    queuesByCommunityId.set(communityId, queue);
  }

  for (const queue of queuesByCommunityId.values()) {
    queue.sort((a, b) => {
      const scoreDiff = b.communityHotScore - a.communityHotScore;
      if (scoreDiff !== 0) return scoreDiff;

      return compareCommunityPostDates(a.post, b.post);
    });
  }

  const pool: GeneralFeedQueueItem[] = [];
  const queueCursorsByCommunityId = new Map<string, number>();
  const loadNextCandidates = (communityId: string, count: number) => {
    const queue = queuesByCommunityId.get(communityId);
    if (!queue) return;

    const cursor = queueCursorsByCommunityId.get(communityId) ?? 0;
    const nextCursor = Math.min(queue.length, cursor + count);

    pool.push(...queue.slice(cursor, nextCursor));
    queueCursorsByCommunityId.set(communityId, nextCursor);
  };

  for (const communityId of queuesByCommunityId.keys()) {
    loadNextCandidates(communityId, GENERAL_FEED_INITIAL_POOL_SIZE_PER_COMMUNITY);
  }

  const rankedItems: GeneralFeedQueueItem[] = [];
  const recentCommunityHistory: string[] = [];
  const totalCandidates = [...queuesByCommunityId.values()].reduce(
    (total, queue) => total + queue.length,
    0,
  );

  while (rankedItems.length < totalCandidates && pool.length > 0) {
    let selectedIndex = 0;
    let selectedScore = Number.NEGATIVE_INFINITY;

    for (let index = 0; index < pool.length; index += 1) {
      const candidate = pool[index];
      const score = generalFeedCandidateScore(candidate, recentCommunityHistory);

      if (score > selectedScore) {
        selectedIndex = index;
        selectedScore = score;
        continue;
      }

      if (score === selectedScore) {
        const selected = pool[selectedIndex];
        const hotScoreDiff = candidate.communityHotScore - selected.communityHotScore;

        if (
          hotScoreDiff > 0 ||
          (hotScoreDiff === 0 && compareCommunityPostDates(candidate.post, selected.post) < 0)
        ) {
          selectedIndex = index;
        }
      }
    }

    const [selected] = pool.splice(selectedIndex, 1);
    rankedItems.push(selected);
    recentCommunityHistory.push(selected.communityId);

    const selectedCommunityPoolSize = pool.filter(
      (candidate) => candidate.communityId === selected.communityId,
    ).length;

    if (selectedCommunityPoolSize <= GENERAL_FEED_REFILL_THRESHOLD_PER_COMMUNITY) {
      loadNextCandidates(selected.communityId, GENERAL_FEED_REFILL_SIZE_PER_COMMUNITY);
    }
  }

  return rankedItems.map((item) => item.post);
};
