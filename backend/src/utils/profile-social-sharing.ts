import { z } from "zod";

export const normalizeInstagramUsername = (value: string) => {
  const input = value.trim();
  if (/^(?:https?:\/\/|(?:www\.)?instagram\.com\/)/i.test(input)) {
    try {
      const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
      const parts = url.pathname.split("/").filter(Boolean);
      if (
        !["instagram.com", "www.instagram.com"].includes(url.hostname.toLowerCase()) ||
        parts.length !== 1 ||
        url.username ||
        url.password
      )
        return input;
      return parts[0].replace(/^@/, "").toLowerCase();
    } catch {
      return input;
    }
  }
  return input.replace(/^@/, "").toLowerCase();
};
export const isInstagramUsername = (value: string) =>
  /^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(value) && !value.includes("..");
export const socialSharingSchema = z
  .object({
    authorized: z.boolean(),
    instagram_collaboration: z.boolean(),
    instagram_username: z.string().max(100).nullable(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.instagram_collaboration && !value.authorized)
      ctx.addIssue({
        code: "custom",
        path: ["instagram_collaboration"],
        message: "Autorize o compartilhamento para solicitar colaboração.",
      });
    if (
      value.authorized &&
      value.instagram_collaboration &&
      !isInstagramUsername(normalizeInstagramUsername(value.instagram_username ?? ""))
    )
      ctx.addIssue({
        code: "custom",
        path: ["instagram_username"],
        message: "Informe um @ válido do Instagram.",
      });
  });
export type SocialSharingInput = z.infer<typeof socialSharingSchema>;
export const socialSharingData = (input: SocialSharingInput | null, now = new Date()) =>
  input === null
    ? {}
    : {
        social_sharing_authorized: input.authorized,
        instagram_collaboration_requested: input.authorized && input.instagram_collaboration,
        instagram_username:
          input.authorized && input.instagram_collaboration
            ? normalizeInstagramUsername(input.instagram_username ?? "")
            : null,
        social_sharing_confirmed_at: now,
      };
