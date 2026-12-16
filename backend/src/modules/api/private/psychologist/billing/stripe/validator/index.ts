import { z } from "zod";
import { referralCodePattern } from "@/modules/billing/referrals/code-format";
import { validator } from "@/utils/validator";

const requestKey = z.uuid();
const quoteRevision = z
  .string()
  .min(3)
  .max(160)
  .regex(/^[A-Za-z0-9_-]+:[1-9][0-9]*$/);
const operationId = z
  .string()
  .min(16)
  .max(64)
  .regex(/^[A-Za-z0-9-]+$/);
const intent = z.literal("courtesy_renewal");
const flowVersion = {
  key: "flow_version",
  custom: z.enum(["credit_only_v1", "credit_referral_v1"]),
  optional: true,
};

export const configValidator = validator({
  query: [{ key: "intent", custom: intent, optional: true }],
});
export const checkoutValidator = validator({
  body: [
    flowVersion,
    { key: "request_key", custom: requestKey },
    { key: "quote_revision", custom: quoteRevision },
    { key: "intent", custom: intent, optional: true },
    {
      key: "referral",
      optional: true,
      custom: z
        .object({
          code: z.string().trim().regex(referralCodePattern),
          terms_version: z.literal("professional-referrals-v1"),
          accepted: z.literal(true),
        })
        .strict()
        .nullable(),
    },
  ],
});
export const cardValidator = validator({
  body: [flowVersion, { key: "request_key", custom: requestKey }],
});
export const confirmValidator = validator({
  params: [{ key: "id", custom: operationId }],
  body: [flowVersion, { key: "confirm_payment", custom: z.boolean(), optional: true }],
});

export const measurementValidator = validator({ params: [{ key: "id", custom: operationId }] });
