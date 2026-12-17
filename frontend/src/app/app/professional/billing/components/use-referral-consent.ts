import { useEffect, useRef } from "react";
import { z } from "zod";
import type { StripeBillingConfig } from "@/api/generator/types/stripe-billing";
import { useFormList } from "@/hooks/form";
import { referralCodePattern } from "@/utils/referral-code";

const schema = (requireAcceptance: boolean) =>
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

export const useReferralConsent = (config: StripeBillingConfig, requireAcceptance = false) => {
  const form = useFormList<{ code: string; accepted: boolean }>({
    fields: [],
    schema: schema(requireAcceptance),
    defaultValues: {
      code: config.referral?.selected_code ?? "",
      accepted: false,
    },
  });
  const code = form.hook.watch("code").trim().toUpperCase();
  const previousCode = useRef(code);
  useEffect(() => {
    if (previousCode.current === code) return;
    previousCode.current = code;
    form.hook.setValue("accepted", false);
  }, [code, form.hook]);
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
