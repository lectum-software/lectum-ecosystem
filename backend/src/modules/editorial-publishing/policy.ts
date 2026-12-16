import { createHash } from "node:crypto";
import { z } from "zod";
export const MAX_PUBLICATION_DELAY_MS = 15 * 60 * 1000;
export const EDITORIAL_EMAIL = "admin@lectum.com.br";
export const EDITORIAL_SHEET = "1tg6Q5fmo-KGz9SSmTJjhfq4K-KTHktMCUJMdzpkD-t0";
export const isAnonymousName = (name: string) =>
  name
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase() === "anonimo";
export const snapshotSchema = z
  .object({
    source_id: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[a-zA-Z0-9_-]+$/),
    approval: z.literal("Aprovado"),
    replaces_revision: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    approved_at: z.iso.datetime({ offset: true }),
    public_name: z.string().trim().min(2).max(120),
    avatar_url: z.union([z.url().max(2048), z.literal("")]),
    title: z.string().trim().min(5).max(200),
    content: z.string().trim().min(10).max(10000),
    community_slug: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[a-z0-9-]+$/),
    scheduled_at: z.iso.datetime({ offset: true }),
    timezone: z.literal("America/Sao_Paulo"),
  })
  .strict()
  .refine((post) => isAnonymousName(post.public_name) || post.avatar_url !== "");
export const importSchema = z
  .object({
    spreadsheet_id: z.literal(EDITORIAL_SHEET),
    posts: z.array(snapshotSchema).min(1).max(100),
  })
  .strict()
  .refine(
    (batch) => new Set(batch.posts.map((post) => post.source_id)).size === batch.posts.length,
  );
export type EditorialSnapshot = z.infer<typeof snapshotSchema>;
export const snapshotHash = (post: EditorialSnapshot) =>
  createHash("sha256")
    .update(
      JSON.stringify([
        post.public_name,
        post.avatar_url,
        post.title,
        post.content,
        post.community_slug,
        new Date(post.scheduled_at).toISOString(),
        post.timezone,
      ]),
    )
    .digest("hex");
export const isEditorialPublishingEnabled = () =>
  process.env.EDITORIAL_PUBLISHING_ENABLED === "true";
export class EditorialError extends Error {
  constructor(
    public readonly code:
      | "editorial_forbidden"
      | "editorial_invalid"
      | "editorial_conflict"
      | "editorial_unavailable",
  ) {
    super(code);
  }
}
export const assertApprovalTime = (post: EditorialSnapshot, now: Date) => {
  if (
    new Date(post.approved_at) > now ||
    new Date(post.scheduled_at) <= now ||
    new Date(post.approved_at) > new Date(post.scheduled_at)
  )
    throw new EditorialError("editorial_invalid");
};
