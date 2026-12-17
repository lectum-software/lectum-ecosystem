import { z } from "zod";

// Accept permanent legacy codes as well as first-name + four-character codes.
export const referralCodePattern = /^(?:[A-F0-9]{16}|[A-Z]{1,6}[A-HJ-NP-Z2-9]{4})$(?![\s\S])/i;

export const referralConsentSchema = (requireAcceptance: boolean) =>
  z
    .object({
      code: z
        .string()
        .trim()
        .refine(
          (value) => !value || referralCodePattern.test(value),
          "Confira o código de indicação.",
        ),
      accepted: z.boolean(),
    })
    .superRefine((value, context) => {
      if ((requireAcceptance || value.code) && !value.accepted)
        context.addIssue({
          code: "custom",
          path: ["accepted"],
          message: "Aceite as condições da assinatura para continuar.",
        });
    });
