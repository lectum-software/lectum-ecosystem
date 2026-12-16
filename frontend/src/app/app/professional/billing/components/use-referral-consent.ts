import { useEffect, useRef } from "react";
import { z } from "zod";
import type { StripeBillingConfig } from "@/api/generator/types/stripe-billing";
import { useFormList } from "@/hooks/form";
import { referralCodePattern } from "@/utils/referral-code";

const schema = z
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
    if (value.code && !value.accepted)
      context.addIssue({
        code: "custom",
        path: ["accepted"],
        message: "Aceite as regras para continuar com a indicação.",
      });
  });

export const useReferralConsent = (config: StripeBillingConfig) => {
  const form = useFormList<{ code: string; accepted: boolean }>({
    fields: [],
    schema,
    defaultValues: {
      code: config.referral?.selected_code ?? "",
      accepted: Boolean(config.referral?.selected_code),
    },
  });
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    if (!config.referral?.enabled || config.referral.selected_code || config.referral.locked)
      return;
    const code = new URLSearchParams(window.location.search).get("indicacao")?.trim();
    if (code && referralCodePattern.test(code)) form.hook.setValue("code", code.toUpperCase());
    // The link supplies only a code. Consent must always be given by the recipient.
  }, [config.referral, form.hook]);
  return form;
};
