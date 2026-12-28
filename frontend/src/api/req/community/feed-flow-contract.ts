import { z } from "zod";
import type { CommunityPost } from "@/api/generator/types/community";

const id = z.string().min(1).max(128);
const nullableText = z.string().nullable();
const count = z.number().int().nonnegative();
const author = z.object({
  id,
  name: z.string(),
  avatar: nullableText,
  role: nullableText,
  type_label: z.string(),
  crp: nullableText,
  verified: z.boolean(),
  featured_badge: nullableText,
  whatsapp_name: nullableText,
  whatsapp_url: nullableText,
  read_only: z.boolean().optional(),
  favorite_available: z.boolean().optional(),
  formation_years: z.number().nullable().optional(),
  show_experience_tag: z.boolean().optional(),
  anonymous: z.boolean().nullable().optional(),
});
const media = z.object({
  id: id.nullable(),
  media_url: z.string().min(1),
  media_type: z.enum(["image", "video"]),
  thumbnail_url: nullableText,
  position: z.number().int(),
});
const reply = z.object({
  distribution_exposure_id: z.string().uuid().optional(),
  id,
  title: nullableText,
  content: z.string(),
  media_url: nullableText,
  media_type: nullableText,
  thumbnail_url: nullableText,
  upvotes_count: count,
  created_at: z.string(),
  edited_at: nullableText,
  parent_reply_id: nullableText,
  parent_content: nullableText,
  saved: z.boolean(),
  author,
});
const community = z.object({
  id,
  name: z.string(),
  slug: id,
  description: nullableText,
  category: nullableText,
  members_count: count,
  avatar_url: nullableText,
  visual_primary_color: nullableText,
  visual_primary_dark_color: nullableText,
  visual_soft_color: nullableText,
  visual_text_color: nullableText,
  visual_gradient_color: nullableText,
  created_at: z.string(),
  following: z.boolean().optional(),
  membership_created_at: nullableText.optional(),
  posts_count: count.optional(),
  new_posts_count: count.optional(),
});
// Use an allowlist: unknown fields from newer APIs must not become private client state.
const post: z.ZodType<CommunityPost> = z.object({
  distribution_exposure_id: z.string().uuid().optional(),
  id,
  title: z.string(),
  content: z.string(),
  anonymous: z.boolean(),
  status: z.literal("publicado"),
  upvotes_count: count,
  downvotes_count: count,
  replies_count: count,
  saves_count: count,
  created_at: z.string(),
  edited_at: nullableText,
  tags: z.array(z.string()),
  featured_badge: nullableText,
  media_url: nullableText,
  media_type: nullableText,
  thumbnail_url: nullableText,
  media_items: z.array(media),
  current_user_vote: z.union([z.literal(1), z.literal(-1), z.null()]),
  saved: z.boolean(),
  muted_by_current_user: z.boolean(),
  has_psychologist_reply: z.boolean(),
  community,
  author,
  highlighted_professional_reply: reply.nullable(),
  other_professional_reply_authors: z
    .array(author.pick({ id: true, name: true, avatar: true }))
    .optional(),
});
const postVideo = z
  .object({
    // Older backends omit this; never infer the batch from a revision or item count.
    batchNumber: z.number().int().min(1).max(2_147_483_647).optional(),
    exposureId: z.string().uuid(),
    professionalId: id,
    postId: id,
    replyId: id.nullable(),
    mediaId: id.nullable(),
    kind: z.enum(["original", "response"]),
    post,
  })
  .refine((item) => {
    if (item.post.id !== item.postId) return false;
    const highlighted = item.post.highlighted_professional_reply;
    if (item.kind === "response") {
      return (
        item.replyId !== null &&
        item.mediaId === null &&
        highlighted?.id === item.replyId &&
        highlighted.author.id === item.professionalId &&
        highlighted.media_type === "video" &&
        Boolean(highlighted.media_url) &&
        highlighted.distribution_exposure_id === item.exposureId &&
        !item.post.distribution_exposure_id &&
        item.post.media_type !== "video" &&
        item.post.media_items.every((entry) => entry.media_type !== "video")
      );
    }
    const selected = item.post.media_items[0];
    return (
      item.replyId === null &&
      highlighted === null &&
      item.post.author.id === item.professionalId &&
      item.post.distribution_exposure_id === item.exposureId &&
      item.post.media_type === "video" &&
      Boolean(item.post.media_url) &&
      item.post.media_items.length === 1 &&
      selected?.id === item.mediaId &&
      selected.media_type === "video" &&
      selected.media_url === item.post.media_url
    );
  });
export const presentationVideo = z
  .object({
    batchNumber: z.number().int().min(1).max(2_147_483_647).optional(),
    exposureId: z.string().uuid(),
    professionalId: id,
    postId: z.null(),
    replyId: z.null(),
    mediaId: z.null(),
    kind: z.literal("presentation"),
    presentation: z.object({
      profileId: id,
      mediaUrl: z.string().min(1),
      bio: z.string(),
      author,
    }),
  })
  .refine(
    (item) =>
      item.presentation.author.id === item.professionalId &&
      item.presentation.author.verified &&
      item.presentation.author.role === "psicologo",
  );
export type FeedPresentationDelivery = z.infer<typeof presentationVideo>;
const video = z.union([postVideo, presentationVideo]);
const batch = z
  .object({
    status: z.enum(["ready", "exhausted"]),
    stateId: z.string().uuid(),
    revision: count.max(2_147_483_647),
    videos: z.array(video).max(5),
    changes: z
      .array(
        z.discriminatedUnion("type", [
          z.object({
            type: z.literal("retireVideo"),
            exposureId: z.string().uuid(),
            reason: z.literal("recent_memory"),
          }),
          z.object({ type: z.literal("contactedPro"), professionalId: id }),
        ]),
      )
      .max(5)
      .optional(),
  })
  .refine((item) => {
    const videos = item.videos;
    return (
      (item.status === "ready" ? videos.length > 0 : videos.length === 0) &&
      (item.changes ?? []).every(
        (change) =>
          change.type !== "retireVideo" ||
          !videos.some((entry) => entry.exposureId === change.exposureId),
      ) &&
      new Set(
        (item.changes ?? []).map((change) =>
          change.type === "retireVideo" ? `v:${change.exposureId}` : `p:${change.professionalId}`,
        ),
      ).size === (item.changes?.length ?? 0) &&
      new Set(videos.map((entry) => entry.exposureId)).size === videos.length &&
      new Set(videos.map((entry) => entry.professionalId)).size === videos.length
    );
  });
export const feedFlowResponseSchema = z.union([
  batch,
  z.object({ status: z.enum(["pending", "conflict", "unavailable", "disabled"]) }),
]);
export type FeedFlowResponse = z.infer<typeof feedFlowResponseSchema>;
export const feedFlowContextSchema = z.discriminatedUnion("surface", [
  z.object({ surface: z.literal("home") }).strict(),
  z.object({ surface: z.literal("community"), communitySlug: id }).strict(),
]);
const command = z.object({ stateId: z.string().uuid(), context: feedFlowContextSchema });
export const feedFlowCommandSchema = z.discriminatedUnion("action", [
  command
    .extend({ action: z.literal("start"), previousStateId: z.string().uuid().optional() })
    .strict()
    .refine((data) => data.previousStateId !== data.stateId),
  command.extend({ action: z.literal("resume") }).strict(),
  command.extend({ action: z.literal("advance"), revision: count.max(2_147_483_646) }).strict(),
]);
export type FeedFlowCommand = z.infer<typeof feedFlowCommandSchema>;
export type FeedFlowContext = z.infer<typeof feedFlowContextSchema>;
