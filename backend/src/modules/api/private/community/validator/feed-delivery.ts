import { z } from "zod";
import { validator } from "@/utils/validator";
import { feedSchema, postsSchema } from "./index";

const trackingId = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/);
export const deliveryIdentitySchema = z
  .object({
    visitor_id: trackingId,
    session_id: trackingId,
    measurement_allowed: z.boolean(),
  })
  .strict();
const body = Object.entries(deliveryIdentitySchema.shape).map(([key, custom]) => ({ key, custom }));
export const feedDeliveryValidator = validator({ ...feedSchema, body });
export const communityDeliveryValidator = validator({ ...postsSchema, body });
export const explicitCommunityPostsValidator = validator({
  ...postsSchema,
  body: [
    {
      key: "hiddenProfessionalIds",
      custom: z.array(z.string().min(1).max(128)).max(500).optional(),
    },
  ],
});
export const explicitThemeFeedValidator = validator({
  ...feedSchema,
  body: [
    { key: "themeCommunityIds", custom: z.array(z.string().min(1).max(128)).max(500).optional() },
    { key: "hiddenCommunityIds", custom: z.array(z.string().min(1).max(128)).max(500).optional() },
    {
      key: "hiddenProfessionalIds",
      custom: z.array(z.string().min(1).max(128)).max(500).optional(),
    },
  ],
});
