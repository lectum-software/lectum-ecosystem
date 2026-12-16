import type Stripe from "stripe";
import { assertCreditSubscription } from "./stripe-credit-setup";
import type { CreditCollectionScope } from "./stripe-credit-types";
import { StripeGatewayError } from "./stripe-error";
import {
  assertStripeFinancialInvoiceScope,
  projectStripeFinancialContract,
} from "./stripe-financial";
import {
  assertStripeMode,
  invoicePeriod,
  requireLocalReference,
  requireStripeId,
  stripeId,
} from "./stripe-projection";
import type { StripeIdentity } from "./stripe-types";

export type ReferralInvoiceScope = CreditCollectionScope & {
  applicationId: string;
  periodStart: Date;
  periodEnd: Date;
};
export type ReferralInvoiceProof = StripeIdentity & {
  applicationId: string;
  localSubscriptionId: string;
  subscriptionId: string;
  invoiceId: string;
  periodStart: Date;
  periodEnd: Date;
  voided: boolean;
  amountPaid: 0;
};

export const projectReferralInvoice = (
  invoice: Stripe.Invoice,
  subscription: Stripe.Subscription,
  identity: StripeIdentity,
  input: ReferralInvoiceScope,
): ReferralInvoiceProof => {
  projectStripeFinancialContract(subscription, identity, input);
  assertStripeFinancialInvoiceScope(invoice, identity, input);
  const period = invoicePeriod(invoice, input.subscriptionId, input.priceId);
  const marker = invoice.metadata?.lectum_referral_application_id;
  const isVoid = invoice.status === "void";
  if (
    invoice.id !== requireStripeId(input.invoiceId, "in") ||
    !period ||
    period.start.getTime() !== input.periodStart.getTime() ||
    period.end.getTime() !== input.periodEnd.getTime() ||
    !["draft", "open", "void"].includes(invoice.status ?? "") ||
    !["subscription_cycle", "subscription_create"].includes(invoice.billing_reason ?? "") ||
    invoice.auto_advance !== false ||
    invoice.collection_method !== "charge_automatically" ||
    invoice.amount_paid !== 0 ||
    (invoice.amount_paid_off_stripe ?? 0) !== 0 ||
    invoice.starting_balance !== 0 ||
    invoice.pre_payment_credit_notes_amount !== 0 ||
    invoice.post_payment_credit_notes_amount !== 0 ||
    invoice.total !== input.amountCents ||
    invoice.lines.data[0]?.amount !== input.amountCents ||
    (isVoid
      ? ![0, input.amountCents].includes(invoice.amount_due)
      : invoice.amount_due !== input.amountCents) ||
    (isVoid
      ? ![0, input.amountCents].includes(invoice.amount_remaining)
      : invoice.amount_remaining !== input.amountCents) ||
    (marker && marker !== requireLocalReference(input.applicationId)) ||
    (isVoid && (marker !== input.applicationId || !invoice.status_transitions.voided_at))
  )
    throw new StripeGatewayError("payment_not_eligible");
  // A cancellation after the void cannot undo coverage. No mutation is allowed on
  // a cancelled contract; reading an already-voided invoice is safe for recovery.
  if (!isVoid) assertCreditSubscription(subscription, identity, input);
  return {
    ...identity,
    applicationId: input.applicationId,
    localSubscriptionId: input.localSubscriptionId,
    subscriptionId: input.subscriptionId,
    invoiceId: input.invoiceId,
    periodStart: period.start,
    periodEnd: period.end,
    voided: isVoid,
    amountPaid: 0,
  };
};

export const readReferralInvoice = async (
  client: Stripe,
  identity: StripeIdentity,
  input: ReferralInvoiceScope,
) => {
  const subscription = await client.subscriptions.retrieve(
    requireStripeId(input.subscriptionId, "sub"),
  );
  const invoice = await client.invoices.retrieve(requireStripeId(input.invoiceId, "in"));
  return projectReferralInvoice(invoice, subscription, identity, input);
};

export const assertUnattemptedReferralPayment = (
  payment: Stripe.InvoicePayment,
  intent: Stripe.PaymentIntent,
  identity: StripeIdentity,
  input: ReferralInvoiceScope,
) => {
  assertStripeMode(payment.livemode, identity);
  assertStripeMode(intent.livemode, identity);
  if (
    !payment.is_default ||
    payment.status !== "open" ||
    payment.amount_paid !== null ||
    payment.status_transitions.paid_at !== null ||
    payment.status_transitions.canceled_at !== null ||
    payment.currency !== "brl" ||
    payment.amount_requested !== input.amountCents ||
    stripeId(payment.invoice, "in") !== input.invoiceId ||
    payment.payment.type !== "payment_intent" ||
    stripeId(payment.payment.payment_intent, "pi") !== intent.id ||
    stripeId(intent.customer, "cus") !== input.customerId ||
    intent.currency !== "brl" ||
    intent.amount !== input.amountCents ||
    intent.amount_received !== 0 ||
    intent.amount_capturable !== 0 ||
    intent.latest_charge !== null ||
    intent.last_payment_error !== null ||
    intent.next_action !== null ||
    !["requires_payment_method", "requires_confirmation"].includes(intent.status)
  )
    throw new StripeGatewayError("payment_not_eligible");
};

const assertNoInvoicePayments = async (
  client: Stripe,
  identity: StripeIdentity,
  input: ReferralInvoiceScope,
) => {
  const payments = await client.invoicePayments.list({ invoice: input.invoiceId, limit: 2 });
  if (payments.has_more || payments.data.length > 1)
    throw new StripeGatewayError("payment_not_eligible");
  if (!payments.data.length) return;
  // Finalization creates one default payment even with auto_advance=false. Only
  // its unattempted intent is safe; never forgive another or an in-flight payment.
  const payment = payments.data[0];
  const intent = await client.paymentIntents.retrieve(
    requireStripeId(stripeId(payment.payment.payment_intent, "pi"), "pi"),
  );
  assertUnattemptedReferralPayment(payment, intent, identity, input);
};

export const voidReferralInvoice = async (
  client: Stripe,
  identity: StripeIdentity,
  input: ReferralInvoiceScope,
  key: (action: string) => string,
) => {
  let proof = await readReferralInvoice(client, identity, input);
  if (proof.voided) return proof;
  await assertNoInvoicePayments(client, identity, input);
  await client.invoices.update(
    input.invoiceId,
    {
      auto_advance: false,
      metadata: { lectum_referral_application_id: requireLocalReference(input.applicationId) },
    },
    { idempotencyKey: key("referral-mark") },
  );
  const invoice = await client.invoices.retrieve(input.invoiceId);
  if (invoice.status === "draft") {
    await client.invoices.finalizeInvoice(
      input.invoiceId,
      { auto_advance: false },
      { idempotencyKey: key("referral-finalize") },
    );
  }
  proof = await readReferralInvoice(client, identity, input);
  if (!proof.voided) {
    await assertNoInvoicePayments(client, identity, input);
    await client.invoices.voidInvoice(
      input.invoiceId,
      {},
      { idempotencyKey: key("referral-void") },
    );
  }
  proof = await readReferralInvoice(client, identity, input);
  if (!proof.voided) throw new StripeGatewayError("payment_not_eligible");
  return proof;
};
