import { z } from "zod";
import { fiscalIdentityInputSchema } from "@/modules/billing/invoices/fiscal-identity";
import { type IValidatorRequest, validator } from "@/utils/validator";

const psychologistParam = {
  key: "id",
  coerse: "string",
  method: "string",
  min: 1,
  max: 120,
} satisfies NonNullable<IValidatorRequest["params"]>[number];

export const showSchema: IValidatorRequest = {
  params: [psychologistParam],
};

export const grantSchema: IValidatorRequest = {
  params: [psychologistParam],
  body: [
    { key: "fiscal_identity", custom: fiscalIdentityInputSchema, optional: true },
    {
      key: "confirmation",
      coerse: "string",
      method: "string",
      min: 1,
      max: 40,
    },
    {
      key: "period_days",
      coerse: "number",
      method: "numeric",
      int: true,
      positive: true,
      max: 365,
    },
    {
      key: "notes",
      coerse: "string",
      method: "string",
      max: 500,
      nullable: true,
      optional: true,
    },
    {
      key: "crp_registration_date",
      coerse: "string",
      method: "string",
      max: 10,
      nullable: true,
      optional: true,
    },
    {
      key: "cpf",
      coerse: "string",
      method: "string",
      max: 14,
      nullable: true,
      optional: true,
    },
    {
      key: "regional_crp",
      coerse: "string",
      method: "string",
      max: 120,
      nullable: true,
      optional: true,
    },
    {
      key: "crp",
      coerse: "string",
      method: "string",
      max: 40,
      nullable: true,
      optional: true,
    },
  ],
};

export const cancelSchema: IValidatorRequest = {
  params: [psychologistParam],
  body: [
    {
      key: "mode",
      custom: z.enum(["period_end", "immediate", "end_referral_trial"]),
      optional: true,
    },
    { key: "subscription_id", custom: z.string().min(1).max(120), optional: true },
    {
      key: "confirmation",
      coerse: "string",
      method: "string",
      min: 1,
      max: 40,
    },
    {
      key: "reason",
      coerse: "string",
      method: "string",
      min: 10,
      max: 500,
    },
  ],
};

export const showValidator = validator(showSchema);
export const cancelReferralValidator = validator({
  params: [psychologistParam],
  body: [
    { key: "operation_id", custom: z.string().min(1).max(120) },
    { key: "confirmation", custom: z.string().min(1).max(40) },
    { key: "reason", custom: z.string().trim().min(10).max(500) },
  ],
});
export const grantValidator = validator(grantSchema);
export const revokeValidator = validator(showSchema);
export const cancelValidator = validator(cancelSchema);

export default showValidator;
