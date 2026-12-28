import type { community, user } from "@/interfaces/objects";

export type CommunityListQuery = {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  scope?: CommunityFeedScope;
};

export type CommunityPostListQuery = {
  page?: number;
  limit?: number;
  search?: string;
  sort?: "opportunities" | "featured" | "new" | "commented" | "voted";
  period?: "week" | "month" | "year" | "all";
};

export type CommunityFeedScope = "all" | "following";

export type CommunityFeedQuery = {
  sort?: "opportunities" | "featured" | "new" | "commented" | "voted";
  period?: "week" | "month" | "year" | "all";
  seed?: number;
  page?: number;
  limit?: number;
  search?: string;
  community?: string;
  scope?: CommunityFeedScope;
};

export type CommunityTopMentorsPeriodValue = "30d" | "90d" | "all";

export type CommunityTopMentorsQuery = {
  period?: CommunityTopMentorsPeriodValue;
  community?: string;
  limit?: number;
};

export type CommunityParams = {
  slug: string;
};

export type CommunitySuggestionBody = {
  theme: string;
};

export type CommunityCreatePostBody = {
  title: string;
  content: string;
  anonymous?: boolean;
  mediaType?: "image" | "video";
  mediaUrl?: string;
  thumbnailUrl?: string;
  mediaItems?: CommunityPostMediaItemInput[];
};

export type CommunityPostMediaItemInput = {
  mediaType: "image";
  mediaUrl: string;
  position?: number;
};

export type CommunityPostMediaUploadResponse = {
  media_url: string;
  media_type: "image" | "video";
};

export type CommunityPostMediaMultipartInitiateBody = {
  fileName?: string;
  mimeType: string;
  size: number;
};

export type CommunityPostMediaMultipartPartBody = {
  partNumber: number | string;
  uploadSessionId: string;
};

export type CommunityPostMediaMultipartPartReference = {
  partId?: string;
  partNumber: number;
  partToken?: string;
};

export type CommunityPostMediaMultipartCompleteBody = {
  parts: CommunityPostMediaMultipartPartReference[];
  uploadSessionId: string;
};

export type CommunityPostMediaMultipartAbortBody = {
  uploadSessionId: string;
};

export type CommunityDTO = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string | null;
  members_count: number;
  avatar_url: string | null;
  visual_primary_color: string | null;
  visual_primary_dark_color: string | null;
  visual_soft_color: string | null;
  visual_text_color: string | null;
  visual_gradient_color: string | null;
  created_at: Date;
  following?: boolean;
  membership_created_at?: Date | null;
  posts_count?: number;
  new_posts_count?: number;
};

export type CommunityDetailDTO = CommunityDTO & {
  posts_count: number;
  following: boolean;
  membership_created_at: Date | null;
  rules: CommunityRuleDTO[];
};

export type CommunityRuleDTO = {
  id: string;
  title: string;
  description: string;
  position: number;
};

export type CommunityAuthorDTO = {
  id: string;
  name: string;
  avatar: string | null;
  role: string | null;
  favorite_available?: boolean;
  type_label: string;
  formation_years?: number | null;
  show_experience_tag?: boolean;
  crp: string | null;
  verified: boolean;
  featured_badge: string | null;
  whatsapp_name: string | null;
  whatsapp_url: string | null;
};

export type CommunityProfessionalReplyDTO = {
  distribution_exposure_id?: string;
  downvotes_count?: number;
  replies_count?: number;
  saves_count?: number;
  current_user_vote?: 1 | -1 | null;
  id: string;
  title: string | null;
  content: string;
  media_url: string | null;
  media_type: string | null;
  thumbnail_url: string | null;
  upvotes_count: number;
  created_at: Date;
  edited_at: Date | null;
  parent_reply_id: string | null;
  parent_content: string | null;
  saved: boolean;
  author: CommunityAuthorDTO;
};

export type CommunitySortPeriodMetricsDTO = {
  week: number;
  month: number;
  year: number;
  all: number;
};

export type CommunityPostSortMetricsDTO = {
  comments: CommunitySortPeriodMetricsDTO;
  upvotes: CommunitySortPeriodMetricsDTO;
  patient_comments_count: number;
  unique_patient_commenters_count: number;
  latest_patient_comment_at: Date | null;
  psychologist_replies_count: number;
  psychologist_video_replies_count: number;
  top_mentor_replies_count: number;
  shares_count: number;
  penalty: number;
};

export type CommunityPostMediaItemDTO = {
  id: string | null;
  media_url: string;
  media_type: "image" | "video";
  thumbnail_url: string | null;
  position: number;
};

export type CommunityPostDTO = {
  distribution_exposure_id?: string;
  id: string;
  title: string;
  content: string;
  anonymous: boolean;
  status: string;
  upvotes_count: number;
  downvotes_count: number;
  replies_count: number;
  saves_count: number;
  created_at: Date;
  edited_at: Date | null;
  tags: string[];
  featured_badge: string | null;
  media_url: string | null;
  media_type: string | null;
  thumbnail_url: string | null;
  media_items: CommunityPostMediaItemDTO[];
  current_user_vote: 1 | -1 | null;
  saved: boolean;
  muted_by_current_user: boolean;
  has_psychologist_reply: boolean;
  community: CommunityDTO;
  author: CommunityAuthorDTO;
  highlighted_professional_reply: CommunityProfessionalReplyDTO | null;
  other_professional_reply_authors?: Pick<CommunityAuthorDTO, "id" | "name" | "avatar">[];
  sort_metrics?: CommunityPostSortMetricsDTO;
};

export type CommunitySuggestionDTO = {
  id: string;
  theme: string;
  status: string;
  created_at: Date;
};

export type CommunityIndexResponse = {
  data: CommunityDTO[];
  categories: string[];
  page: number;
  pages: number;
  count: number;
  scope?: CommunityFeedScope;
  following_count?: number;
  new_posts_today_count?: number;
};

export type CommunityPostsResponse = {
  community: CommunityDTO;
  data: CommunityPostDTO[];
  page: number;
  pages: number;
  count: number;
};

export type CommunityFeedResponse = {
  data: CommunityPostDTO[];
  page: number;
  pages: number;
  count: number;
  scope: CommunityFeedScope;
  community_slug: string | null;
  following_count?: number;
};

export type CommunityDetailResponse = {
  community: CommunityDetailDTO;
  participation: {
    following: boolean;
    member_since: Date | null;
    can_post: boolean;
  };
};

export type CommunityMembershipResponse = {
  community: CommunityDetailDTO;
  following: boolean;
};

export type CommunityTopMentorsPeriod = {
  key: CommunityTopMentorsPeriodValue;
  label: string;
  start_at: Date | null;
  end_at: Date;
};

export type CommunityTopMentorMetricsDTO = {
  upvotes_received: number;
  downvotes_received: number;
  comments_received: number;
  shares_received: number;
  saves_received: number;
  community_whatsapp_clicks: number;
  posts_published: number;
  reply_coverage_count: number;
  replies_published: number;
  video_replies_published: number;
  active_days: number;
  removed_posts: number;
  removed_posts_penalty: number;
  participation_events: number;
};

export type CommunityTopMentorBreakdownDTO = {
  upvotes_points: number;
  downvotes_penalty: number;
  comments_points: number;
  shares_points: number;
  saves_points: number;
  community_whatsapp_points: number;
  posts_points: number;
  reply_coverage_points: number;
  replies_points: number;
  video_replies_points: number;
  active_days_points: number;
  removed_posts_penalty: number;
};

export type CommunityTopMentorDTO = {
  position: number;
  score: number;
  badge: string | null;
  professional: {
    id: string;
    name: string;
    type_label: string;
    avatar: string | null;
    headline: string | null;
    crp: string | null;
    rating_avg: number;
    rating_count: number;
    profile_url: string;
    whatsapp_name: string | null;
    whatsapp_url: string | null;
  };
  metrics: CommunityTopMentorMetricsDTO;
  score_breakdown: CommunityTopMentorBreakdownDTO;
};

export type CommunityTopMentorsResponse = {
  data: CommunityTopMentorDTO[];
  period: CommunityTopMentorsPeriod;
  community: CommunityDTO | null;
  formula: {
    upvote_weight: number;
    downvote_weight: number;
    comment_weight: number;
    share_weight: number;
    save_weight: number;
    community_whatsapp_weight: number;
    reply_coverage_weight: number;
    reply_weight: number;
    video_reply_weight: number;
    post_weight: number;
    active_day_weight: number;
    removed_post_penalty_step: number;
    description: string;
    notes: string[];
  };
  count: number;
};

export type ICommunityIndexDTO = {
  q: CommunityListQuery;
  auth?: user;
};

export type ICommunityShowDTO = {
  p: CommunityParams;
  auth?: user;
};

export type ICommunitySuggestionDTO = {
  b: CommunitySuggestionBody;
  auth: user;
};

export type ICommunityMembershipDTO = {
  p: CommunityParams;
  auth: user;
};

export type ICommunityCreatePostDTO = {
  p: CommunityParams;
  b: CommunityCreatePostBody;
  auth: user;
};

export type ICommunityUploadPostMediaDTO = {
  p: CommunityParams;
  auth: user;
  file?: Express.Multer.File & { key?: string; path?: string };
};

export type ICommunityInitiatePostMediaMultipartDTO = {
  p: CommunityParams;
  b: CommunityPostMediaMultipartInitiateBody;
  auth: user;
};

export type ICommunityUploadPostMediaMultipartPartDTO = {
  p: CommunityParams;
  b: CommunityPostMediaMultipartPartBody;
  auth: user;
  file?: Express.Multer.File;
};

export type ICommunityCompletePostMediaMultipartDTO = {
  p: CommunityParams;
  b: CommunityPostMediaMultipartCompleteBody;
  auth: user;
};

export type ICommunityAbortPostMediaMultipartDTO = {
  p: CommunityParams;
  b: CommunityPostMediaMultipartAbortBody;
  auth: user;
};

export type ICommunityPostsDTO = {
  p: CommunityParams;
  q: CommunityPostListQuery;
  auth?: user;
  guestHiddenProfessionalIds?: readonly string[];
};

export type ICommunityFeedDTO = {
  q: CommunityFeedQuery;
  auth?: user;
  explicitThemeCommunityIds?: readonly string[];
  guestHiddenCommunityIds?: readonly string[];
  guestHiddenProfessionalIds?: readonly string[];
};

export type ICommunityTopMentorsDTO = {
  q: CommunityTopMentorsQuery;
  auth?: user;
};

export const toCommunityDTO = (item: community & { id: string; name: string; slug: string }) => ({
  id: item.id,
  name: item.name,
  slug: item.slug,
  description: item.description ?? null,
  category: item.category ?? null,
  members_count: item.members_count ?? 0,
  avatar_url: item.avatar_url ?? null,
  visual_primary_color: item.visual_primary_color ?? null,
  visual_primary_dark_color: item.visual_primary_dark_color ?? null,
  visual_soft_color: item.visual_soft_color ?? null,
  visual_text_color: item.visual_text_color ?? null,
  visual_gradient_color: item.visual_gradient_color ?? null,
  created_at: item.createdAt ?? new Date(0),
});
