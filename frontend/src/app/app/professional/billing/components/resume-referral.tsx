"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import keys from "@/api/cache/keys";
import { getPsychologistBillingCurrent } from "@/api/req/psychologist-billing";
import { LoadingState } from "@/components/ui/loading-state";
import { PrivateTemplate } from "@/templates/private";
import {
  isProfessionalSubscriptionActive,
  PSYCHOLOGIST_ONBOARDING_PATHS,
} from "@/utils/psychologist-onboarding";
import { StripeRecoveryAction } from "./stripe-recovery-action";

export function ResumeReferral() {
  const router = useRouter();
  const current = useQuery({
    queryKey: keys.psychologistBilling.current(),
    queryFn: getPsychologistBillingCurrent,
    retry: false,
  });
  const destination =
    current.isSuccess && current.isFetchedAfterMount && !current.isFetching
      ? isProfessionalSubscriptionActive(current.data.current)
        ? PSYCHOLOGIST_ONBOARDING_PATHS.completion
        : current.data.referral_registration_pending
          ? current.data.billing_address_complete
            ? PSYCHOLOGIST_ONBOARDING_PATHS.cfp
            : PSYCHOLOGIST_ONBOARDING_PATHS.billingAddress
          : null
      : null;
  useEffect(() => {
    if (destination) router.replace(destination);
  }, [destination, router]);
  return (
    <PrivateTemplate>
      <section className="mx-auto w-full max-w-[430px] py-6">
        {current.isPending || current.isFetching || destination ? (
          <LoadingState label="Continuando seu cadastro" />
        ) : (
          <StripeRecoveryAction />
        )}
      </section>
    </PrivateTemplate>
  );
}
