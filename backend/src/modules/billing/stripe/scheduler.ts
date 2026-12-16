import { recoverMarketingSubscriptions } from "@/modules/marketing/recovery";
import { processCancelledReferralCredits } from "../referrals/cancelled-coverage";
import { processReferralNotices } from "../referrals/notifications";
import { processReferralReminders } from "../referrals/reminder-worker";
import { processReferralTrials } from "../referrals/trial-worker";
import { processStripeCollections, stripeCollectionsEnabled } from "./collection-service";
import { processStripeFinancialReconciliations } from "./financial-ledger/service";
import { processStripeInbox } from "./inbox";

let timer: ReturnType<typeof setTimeout> | undefined;
let stopped = true;
const enabled = () => process.env.BILLING_STRIPE_RECONCILIATION_ENABLED === "true";

const tick = async () => {
  try {
    if (enabled()) {
      await processStripeInbox();
      await processStripeFinancialReconciliations();
    }
  } catch {
    console.warn("[BILLING_STRIPE] Conciliação indisponível.");
  } finally {
    try {
      if (stripeCollectionsEnabled()) await processStripeCollections();
    } catch {
      console.warn("[BILLING_STRIPE] Agenda de cobrança indisponível.");
    }
    await recoverMarketingSubscriptions();
    try {
      await processCancelledReferralCredits();
    } catch {
      console.warn("[BILLING_REFERRAL] Creditos apos cancelamento aguardando processamento.");
    }
    try {
      await processReferralTrials();
    } catch {
      console.warn("[BILLING_REFERRAL] Ativacoes aguardando processamento.");
    }
    try {
      await processReferralReminders();
    } catch {
      console.warn("[BILLING_REFERRAL] Lembretes aguardando processamento.");
    }
    try {
      await processReferralNotices();
    } catch {
      console.warn("[BILLING_REFERRAL] Avisos aguardando processamento.");
    }
    if (!stopped) timer = setTimeout(tick, 60_000);
  }
};

export const startStripeBillingScheduler = () => {
  if (!stopped || (!enabled() && !stripeCollectionsEnabled())) return;
  stopped = false;
  timer = setTimeout(tick, 30_000);
};

export const stopStripeBillingScheduler = () => {
  stopped = true;
  clearTimeout(timer);
};
