import { useEffect, useState } from "react";
import { checkReferralCode } from "@/api/req/psychologist-billing/referrals";
import { referralCodePattern } from "@/utils/referral-code";

type Status = "idle" | "checking" | "available" | "unavailable" | "error";

export function useReferralAvailability(value: string, enabled: boolean) {
  const code = value.trim().toUpperCase();
  const [result, setResult] = useState<{ code: string; status: Status; attempt: number } | null>(
    null,
  );
  const [retry, setRetry] = useState(0);
  // Discard previous feedback during render, before a new code can be painted green.
  if (result && result.code !== code) setResult(null);
  useEffect(() => {
    if (!enabled || !code) return;
    const update = (status: Status) => setResult({ code, status, attempt: retry });
    update("checking");
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (!referralCodePattern.test(code)) {
        update("unavailable");
        return;
      }
      try {
        const response = await checkReferralCode(code, controller.signal);
        if (!controller.signal.aborted)
          update(
            response.available === true
              ? "available"
              : response.available === false
                ? "unavailable"
                : "error",
          );
      } catch {
        if (!controller.signal.aborted) update("error");
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [code, enabled, retry]);
  const status: Status =
    !enabled || !code
      ? "idle"
      : result?.code === code && result.attempt === retry
        ? result.status
        : "checking";
  return {
    status,
    retry: () => {
      setResult(null);
      setRetry((value) => value + 1);
    },
  };
}
