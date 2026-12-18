import prisma from "@/infra/database/prisma";
import { getNewSubscriptionGatewayName, getStripeGateway } from "../payment-gateway";
import type { StripeIdentity } from "../payment-gateway/stripe-types";
import { referralIdentityHashes } from "../referrals/identity";
import { REFERRAL_TERMS_VERSION } from "../referrals/trial-policy";
import {
  hasScopedStripeCardMaintenance,
  isStripeCheckoutPriceAvailable,
  type StripePriceSnapshot,
  stripeConfigPendingOperation,
} from "./config-policy";
import { type CheckoutIntent, StripeBillingError } from "./policy";
import { StripeBillingRepository } from "./repository";

export const assertStripePrice = async (price: StripePriceSnapshot, identity: StripeIdentity) => {
  const remote = await getStripeGateway().getStripePlan(price.external_price_id);
  if (!isStripeCheckoutPriceAvailable(price, identity, remote)) {
    throw new StripeBillingError("billing_checkout_disabled", 503);
  }
};

export const stripeBillingConfig = async (userId: string, intent: CheckoutIntent) => {
  const repository = new StripeBillingRepository();
  const profile = await repository.profile(userId);
  if (!profile) throw new StripeBillingError("billing_operation_not_found", 404);
  const contracts = await repository.subscriptions(profile.id);
  const now = new Date();
  const current = contracts.find(
    (row) =>
      row.gateway_subscription_id &&
      (["ativa", "inativa", "inadimplente"].includes(row.status) ||
        (row.current_period_end && row.current_period_end > now)),
  );
  const legacyPaymentMethodProvider =
    current?.gateway === "mercadopago" ? "mercadopago" : "disabled";
  const checkoutProvider = getNewSubscriptionGatewayName();
  const base = {
    enabled: false,
    checkout_provider: checkoutProvider,
    payment_method_provider: legacyPaymentMethodProvider,
    pending_operation: null,
  };
  if (checkoutProvider !== "stripe" && !contracts.some((row) => row.gateway === "stripe"))
    return base;
  const gateway = getStripeGateway();
  const identity = gateway.identity;
  const pending =
    (await repository.pending(userId, identity)) ??
    (await repository.pendingCollection(userId, identity));
  const customer = await repository.customerForUser(userId, identity);
  const referralSelection =
    pending?.kind === "checkout"
      ? await prisma.professional_referral_checkout.findUnique({
          where: { operation_id: pending.id },
        })
      : null;
  let referralIdentityReady = false;
  try {
    const recipient = await prisma.psychologist_profile.findUnique({ where: { id: profile.id } });
    if (recipient) {
      referralIdentityHashes(recipient);
      referralIdentityReady = true;
    }
  } catch {
    /* Missing identity or deployment key cannot enable referral admission. */
  }
  const priorReferral = await prisma.professional_referral_registration.findUnique({
    where: { recipient_id: profile.id },
    select: { subscription_id: true },
  });
  const referralEnabled =
    (!priorReferral || priorReferral.subscription_id === pending?.subscription_id) &&
    process.env.BILLING_REFERRALS_ENABLED === "true" &&
    process.env.BILLING_REFERRAL_CHECKOUT_ENABLED === "true" &&
    intent === "subscription";
  const preserved = {
    ...base,
    referral_checkout_cancellation_available: true,
    pending_operation: stripeConfigPendingOperation(pending),
    ...(referralEnabled || referralSelection
      ? {
          referral: {
            enabled: referralEnabled,
            terms_version: REFERRAL_TERMS_VERSION,
            identity_ready: referralIdentityReady,
            selected_code: referralSelection?.code ?? null,
            locked: Boolean(
              pending?.provider_payment_method_id ||
                pending?.provider_subscription_id ||
                pending?.provider_intent_id,
            ),
          },
        }
      : {}),
  };
  try {
    await gateway.verifyIdentity();
  } catch {
    // Never serve another merchant's SDK configuration, nor erase a durable pending operation.
    return preserved;
  }
  const maintenance = {
    ...preserved,
    payment_method_provider: hasScopedStripeCardMaintenance({
      userId,
      profileId: profile.id,
      currentContractId: current?.id ?? null,
      identity,
      contracts,
      customer,
      pending,
    })
      ? "stripe"
      : legacyPaymentMethodProvider,
    publishable_key: gateway.publicConfiguration.publishableKey,
  };
  if (process.env.BILLING_STRIPE_COLLECTION_ENABLED !== "true") return maintenance;
  // A setup for an existing contract neither quotes a new price nor depends on a sales offer.
  if (
    pending?.kind === "payment_method" ||
    (checkoutProvider !== "stripe" && pending?.kind !== "collection")
  )
    return maintenance;
  try {
    await gateway.verifyCheckoutReadiness();
  } catch {
    return maintenance;
  }
  const configured = await repository.offer(identity);
  const price = pending?.price_version_id
    ? await repository.price(pending.price_version_id, identity)
    : configured?.price;
  if (!price) return maintenance;
  try {
    if (pending?.kind !== "collection") await assertStripePrice(price, identity);
  } catch {
    // An archived/unavailable sales price blocks only new checkout, not scoped card maintenance.
    return maintenance;
  }
  const courtesy = contracts.find(
    (row) =>
      row.source === "admin_grant" &&
      row.status === "ativa" &&
      row.current_period_end &&
      row.current_period_end > now,
  );
  const effectiveIntent =
    pending?.intent === "courtesy_renewal" ? "courtesy_renewal" : pending ? "subscription" : intent;
  const start = pending
    ? pending.scheduled_start_at
    : effectiveIntent === "courtesy_renewal"
      ? (courtesy?.current_period_end ?? null)
      : null;
  if (!pending && effectiveIntent === "courtesy_renewal" && !start)
    throw new StripeBillingError("billing_courtesy_unavailable");
  return {
    ...maintenance,
    ...(pending?.kind === "collection" ? { checkout_provider: "stripe" } : {}),
    enabled: Boolean(configured || pending),
    quote: {
      revision:
        pending?.quote_revision ??
        (configured ? `${configured.offer.id}:${configured.offer.revision}` : "unavailable"),
      amount_cents: price.amount_cents,
      amount_due_now_cents:
        start || referralSelection || pending?.kind === "payment_method" ? 0 : price.amount_cents,
      currency: "brl",
      interval: "month",
      intent: effectiveIntent,
      scheduled_start_at: start?.toISOString() ?? null,
    },
  };
};
