import type { Community, CommunityAuthor, CommunityPostMediaItem } from "./community";

export type PostContentVideo = {
  distribution_exposure_id?: string;
  id: string;
  post_id: string;
  reply_id: string | null;
  media_item_id: string | null;
  media_url: string;
  thumbnail_url: string | null;
  content: string;
  title: string | null;
  author: CommunityAuthor;
  upvotes_count: number;
  current_user_vote: 1 | -1 | null;
  saved: boolean;
  replies_count: number;
  /** All visible descendants of this video; replies_count retains its direct-child meaning. */
  descendants_count?: number;
  responding_to: { id: string; title: string | null; content: string } | null;
  community: Community;
};

export type PostContentVideosQuery = {
  orderToken?: string;
  page?: number;
  limit?: number;
  /** Initial request only; continuations inherit the snapshot's focus. */
  focusReplyId?: string;
  /** Pass next_cursor on every continuation; do not continue by page alone. */
  cursor?: string;
};

export type PostContentVideosResponse = {
  data: PostContentVideo[];
  page: number;
  pages: number;
  count: number;
  /** Stable-order continuation. Null means finished; HTTP 410 means reopen the queue. */
  next_cursor: string | null;
};

export type PostDetail = {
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
  created_at: string;
  edited_at: string | null;
  tags: string[];
  featured_badge: string | null;
  media_url: string | null;
  media_type: string | null;
  thumbnail_url: string | null;
  media_items: CommunityPostMediaItem[];
  current_user_vote: 1 | -1 | null;
  saved: boolean;
  muted_by_current_user: boolean;
  has_psychologist_reply: boolean;
  has_psychologist_video_reply?: boolean;
  community: Community;
  author: CommunityAuthor;
};

export type PostReply = {
  distribution_exposure_id?: string;
  id: string;
  title: string | null;
  content: string;
  media_url: string | null;
  media_type: string | null;
  thumbnail_url: string | null;
  upvotes_count: number;
  downvotes_count: number;
  replies_count: number;
  descendants_count?: number;
  created_at: string;
  edited_at: string | null;
  parent_reply_id: string | null;
  parent_content: string | null;
  is_post_author: boolean;
  current_user_vote: 1 | -1 | null;
  saved: boolean;
  author: CommunityAuthor;
  replies: PostReply[];
};

export type UserPostsType = "all" | "posts" | "replies";

export type UserPostsQuery = {
  page?: number;
  limit?: number;
  type?: UserPostsType;
};

export type PostProfessionalReply = {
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
  created_at: string;
  edited_at: string | null;
  parent_reply_id: string | null;
  parent_content: string | null;
  saved: boolean;
  author: CommunityAuthor;
};

export type PostListPost = PostDetail & {
  highlighted_professional_reply: PostProfessionalReply | null;
  other_professional_reply_authors?: Pick<CommunityAuthor, "id" | "name" | "avatar">[];
};

export type UserPostReply = {
  /** Owner-only profile visibility; absent from older APIs and public lists. */
  hidden_from_profile?: boolean;
  id: string;
  title: string | null;
  content: string;
  media_url: string | null;
  media_type: string | null;
  thumbnail_url: string | null;
  upvotes_count: number;
  downvotes_count: number;
  saves_count: number;
  replies_received_count: number;
  has_verified_professional_reply: boolean;
  created_at: string;
  edited_at: string | null;
  parent_reply_id: string | null;
  parent_content: string | null;
  current_user_vote: 1 | -1 | null;
  saved: boolean;
  author: CommunityAuthor;
};

export type UserPostListItem = {
  /** Private metric: present only on the psychologist owner mine endpoint. */
  whatsapp_clicks_count?: number;
  id: string;
  type: "post" | "reply";
  created_at: string;
  saved_at: string | null;
  status: string;
  saved: boolean;
  post: PostListPost;
  reply: UserPostReply | null;
};

export type PostDetailResponse = {
  post: PostDetail;
};

export type PostRepliesQuery = {
  order?: string;
  orderToken?: string;
  featuredReplyId?: string;
  focusReplyId?: string;
  page?: number;
  limit?: number;
};

export type PostRepliesResponse = {
  order_token?: string;
  data: PostReply[];
  page: number;
  pages: number;
  count: number;
};

export type PostReplyThreadResponse = {
  reply: PostReply;
};

export type UserPostsResponse = {
  data: UserPostListItem[];
  items: UserPostListItem[];
  page: number;
  pages: number;
  count: number;
  total: number;
  limit: number;
};

export type CreatePostReplyPayload = {
  content: string;
  mediaType?: "image" | "video";
  mediaUrl?: string;
  thumbnailUrl?: string;
  parentReplyId?: string;
};

export type UpdatePostPayload = {
  title: string;
  content: string;
  mediaType?: "image" | "video" | null;
  mediaUrl?: string | null;
  thumbnailUrl?: string | null;
  mediaItems?: Array<{
    mediaType: "image";
    mediaUrl: string;
    position?: number;
  }> | null;
};

export type PostUpdateResponse = PostDetail;

export type UpdatePostReplyPayload = {
  content: string;
  mediaType?: "image" | "video" | null;
  mediaUrl?: string | null;
  thumbnailUrl?: string | null;
};

export type PostReplyUpdateResponse = PostReply;

export type PostReplyMediaUploadResponse = {
  media_url: string;
  media_type: "image" | "video";
};

export type PostReplyMediaMultipartInitiatePayload = {
  fileName: string;
  mimeType: string;
  size: number;
};

export type PostReplyMediaMultipartInitiateResponse = {
  chunk_size: number;
  max_file_size: number;
  upload_session_id: string;
};

export type PostReplyMediaMultipartPartResponse = {
  part_id?: string;
  part_number: number;
  part_token?: string;
};

export type PostReplyMediaMultipartCompletePayload = {
  parts: Array<{
    partNumber: number;
    partId: string;
  }>;
  uploadSessionId: string;
};

export type PostReportReason = "spam" | "abuse" | "self_harm" | "privacy" | "other";

export type PostReportPayload = {
  description?: string;
  reason: PostReportReason;
};

export type PostReportResponse = {
  id: string;
  post_id: string;
  reply_id: string | null;
  target_id: string;
  target_type: "post" | "reply";
  reason: PostReportReason | string;
  description: string | null;
  status: string;
  created_at: string;
};

export type PostReplyDeleteResponse = {
  post_id: string;
  reply_ids: string[];
  deleted_count: number;
  replies_count: number;
};

export type PostDeleteResponse = {
  post_id: string;
  deleted: boolean;
  replies_deleted_count: number;
};

export type PostMuteResponse = {
  post_id: string;
  muted: boolean;
};

export type PostVotePayload = {
  value: 1 | -1;
  replyId?: string;
};

export type PostSharePayload = {
  channel?: "clipboard" | "web_share";
  replyId?: string;
};

export type PostVoteResponse = {
  target_type: "post" | "reply";
  post_id: string;
  reply_id: string | null;
  value: 1 | -1 | null;
  upvotes_count: number;
  downvotes_count: number | null;
};

export type PostShareResponse = {
  id: string;
  post_id: string;
  reply_id: string | null;
  target_type: "post" | "reply";
  notification_event_id: string | null;
  shared: boolean;
};

export type PostShareVideoArtifactRenderJobStatus =
  | "queued"
  | "processing"
  | "completed"
  | "failed"
  | "cancel_requested"
  | "canceled";

export type PostShareVideoArtifactRenderJobResponse = {
  completed_at: string | null;
  created_at: string;
  download_url: string | null;
  failed_at: string | null;
  failure_code: "canceled" | "invalid_video" | "processing_failed" | null;
  job_id: string;
  output_size_bytes: number | null;
  progress: number;
  ready: boolean;
  retry_after_ms: number;
  started_at: string | null;
  status: PostShareVideoArtifactRenderJobStatus;
};

export type PostSaveResponse = {
  target_type: "post" | "reply";
  post_id: string;
  reply_id: string | null;
  saved: boolean;
  saves_count: number | null;
};
