import { useEffect, useRef } from "react";
import type { StripeBillingConfig } from "@/api/generator/types/stripe-billing";
import { useFormList } from "@/hooks/form";
import { referralCodePattern, referralConsentSchema } from "@/utils/referral-code";

export const useReferralConsent = (config: StripeBillingConfig, requireAcceptance = false) => {
  const form = useFormList<{ code: string; accepted: boolean }>({
    fields: [],
    schema: referralConsentSchema(requireAcceptance),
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
