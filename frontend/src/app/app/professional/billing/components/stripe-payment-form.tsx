"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import type { Stripe, StripeElementsOptions } from "@stripe/stripe-js";
import { loadStripe } from "@stripe/stripe-js/pure";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { StripeBillingConfig, StripeBillingKind } from "@/api/generator/types/stripe-billing";
import { ReferralRulesModal } from "@/components/billing/referral-rules-modal";
import { CheckboxController, InputController } from "@/components/controllers";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingState } from "@/components/ui/loading-state";
import { Button } from "@/registry/new-york-v4/ui/button";
import {
  buildStripeBillingReturnUrl,
  canRetryStripeBillingOperation,
  getStripeElementErrorMessage,
  isStripeBillingQuoteValid,
  isStripePublishableKey,
  readStripeBillingConfirmation,
} from "@/utils/stripe-billing";
import { useReferralAvailability } from "./use-referral-availability";
import { useReferralConsent } from "./use-referral-consent";
import { useStripeOperation } from "./use-stripe-operation";

const stripeInstances = new Map<string, Promise<Stripe | null>>();
const stripeForKey = (key: string) => {
  const existing = stripeInstances.get(key);
  if (existing) return existing;
  const instance = loadStripe(key).catch(() => null);
  stripeInstances.set(key, instance);
  return instance;
};

type Props = {
  config: StripeBillingConfig;
  kind: StripeBillingKind;
  onComplete: () => Promise<boolean>;
  cardHeader?: ReactNode;
};

const PaymentForm = ({ config, kind, onComplete, cardHeader }: Props) => {
  const stripe = useStripe();
  const elements = useElements();
  const submitLock = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [ready, setReady] = useState(false);
  const [elementError, setElementError] = useState("");
  const [referralExpanded, setReferralExpanded] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const rulesLinkRef = useRef<HTMLAnchorElement>(null);
  const operation = useStripeOperation({
    kind,
    initialOperation: config.pending_operation?.kind === kind ? config.pending_operation : null,
    quote: config.quote,
    onComplete,
  });
  const state = operation.operation?.state;
  const canConfirm = !state || state === "requires_confirmation";
  const actionOnly = operation.operation?.confirmation_kind === "action";
  const retryable = canRetryStripeBillingOperation(state);
  const needsCardUpdate =
    operation.operation?.error_code === "billing_payment_method_update_required" ||
    operation.operation?.error_code === "billing_payment_method_credit_card_only";
  const busy = submitting || operation.busy;
  const courtesy = kind === "checkout" && config.quote?.intent === "courtesy_renewal";
  const requiresAcceptance = kind === "checkout" && !actionOnly;
  const referralForm = useReferralConsent(config, requiresAcceptance);
  const referralCode = referralForm.hook.watch("code").trim();
  const showReferral =
    kind === "checkout" &&
    !courtesy &&
    Boolean(config.referral?.enabled || config.referral?.selected_code);
  const referralPending = operation.operation?.referral_status === "pending_validation";
  const availability = useReferralAvailability(
    referralCode,
    canConfirm && !actionOnly && showReferral && Boolean(config.referral?.enabled),
  );
  const acceptanceError = referralForm.hook.formState.errors.accepted;
  const { setFocus } = referralForm.hook;
  useEffect(() => {
    if (!busy && acceptanceError) setFocus("accepted");
  }, [busy, acceptanceError, setFocus]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!stripe || (!actionOnly && !elements) || submitLock.current || busy || !canConfirm) return;
    submitLock.current = true;
    setSubmitting(true);
    setElementError("");
    try {
      if (requiresAcceptance && !(await referralForm.hook.trigger("accepted"))) {
        return;
      }
      if (showReferral && !actionOnly && !config.referral?.locked) {
        if (!(await referralForm.hook.trigger("code"))) {
          setReferralExpanded(true);
          return;
        }
        if (referralCode && !config.referral?.identity_ready) {
          setReferralExpanded(true);
          referralForm.hook.setError("code", {
            message: "Complete seu CPF e CRP no cadastro antes de continuar.",
          });
          return;
        }
      }
      if (!actionOnly && elements) {
        const validation = await elements.submit();
        if (validation.error) {
          setElementError(getStripeElementErrorMessage(validation.error));
          return;
        }
      }
      const result = await operation.begin(
        showReferral && config.referral && !config.referral.locked && !actionOnly
          ? referralCode
            ? { code: referralCode, terms_version: config.referral.terms_version, accepted: true }
            : null
          : undefined,
      );
      if (result?.operation.state !== "requires_confirmation") return;
      let confirmation = readStripeBillingConfirmation(result);
      if (!confirmation || (kind === "payment_method" && confirmation.type !== "setup")) {
        setElementError(getStripeElementErrorMessage(null));
        return;
      }
      if (confirmation.type === "setup") {
        if (!elements || actionOnly) {
          setElementError(getStripeElementErrorMessage(null));
          return;
        }
        const confirmed = await stripe.confirmSetup({
          elements,
          clientSecret: confirmation.client_secret,
          confirmParams: {
            return_url: buildStripeBillingReturnUrl(
              window.location.origin,
              kind,
              result.operation.id,
            ),
          },
          redirect: "if_required",
        });
        if (confirmed.error) {
          setElementError(getStripeElementErrorMessage(confirmed.error));
          return;
        }
        // The server validates the saved card before creating/confirming any payment.
        const verified = await operation.verify(true);
        if (verified?.operation.state !== "requires_confirmation") return;
        confirmation = readStripeBillingConfirmation(verified);
        if (kind === "payment_method" || confirmation?.type !== "action") return;
      }
      // Only bank authentication is performed here. Manual payment confirmation stays server-side.
      const authenticated = await stripe.handleNextAction({
        clientSecret: confirmation.client_secret,
      });
      if (authenticated.error) {
        setElementError(getStripeElementErrorMessage(authenticated.error));
        return;
      }
      await operation.verify(true);
    } catch {
      setElementError(getStripeElementErrorMessage(null));
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <form
      className="grid gap-4"
      onSubmit={submit}
      data-lectum-pull-refresh-block={busy ? "true" : undefined}
    >
      {canConfirm && !actionOnly && showReferral ? (
        <details
          className="group rounded-[var(--lectum-card-radius)] border border-border bg-surface shadow-[var(--lectum-shadow-soft)]"
          open={referralExpanded}
          onToggle={(event) => setReferralExpanded(event.currentTarget.open)}
        >
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--lectum-card-radius)] p-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:px-6 [&::-webkit-details-marker]:hidden">
            <span>Código de indicação (opcional)</span>
            <ChevronDown
              className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </summary>
          <div className="grid gap-2 px-4 pb-4 md:px-6 md:pb-6">
            <label htmlFor="referral-code" className="text-sm leading-6 text-muted">
              Insira abaixo o código de indicação que você recebeu.
            </label>
            <InputController
              field="input"
              control={referralForm.hook.control}
              name="code"
              id="referral-code"
              max={16}
              autoComplete="off"
              disabled={busy || config.referral?.locked || !config.referral?.enabled}
            />
            <div
              className="min-h-12 text-sm leading-6"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {availability.status === "available" ? (
                <p className="text-green-700 dark:text-green-400">Código disponível.</p>
              ) : availability.status === "unavailable" ? (
                <p className="text-red-700 dark:text-red-400">
                  Código indisponível. Confira o código informado.
                </p>
              ) : availability.status === "checking" ? (
                <p className="text-muted">Verificando código...</p>
              ) : availability.status === "error" ? (
                <p className="text-muted">
                  Não foi possível verificar o código.{" "}
                  <button
                    type="button"
                    className="font-medium text-primary underline"
                    onClick={availability.retry}
                    disabled={busy}
                  >
                    Tentar novamente
                  </button>
                </p>
              ) : null}
            </div>
          </div>
        </details>
      ) : null}
      <div
        className={
          cardHeader
            ? "grid gap-4 rounded-[var(--lectum-card-radius)] border border-border bg-surface p-4 shadow-[var(--lectum-shadow-soft)] md:p-6"
            : "grid gap-4"
        }
      >
        {cardHeader}
        {canConfirm ? (
          <>
            {actionOnly ? (
              <InlineAlert title="Confirme o pagamento">
                Continue para confirmar o pagamento pendente. Se o banco solicitar, você poderá
                autenticar o cartão nesta etapa. Isso não cria outra assinatura.
              </InlineAlert>
            ) : (
              <>
                {!ready ? (
                  <LoadingState className="min-h-24" label="Carregando campos seguros do cartão" />
                ) : null}
                <PaymentElement
                  options={{
                    layout: "tabs",
                    readOnly: busy,
                    terms: { card: "never" },
                    wallets: { applePay: "never", googlePay: "never", link: "never" },
                  }}
                  onReady={() => setReady(true)}
                  onLoadError={() =>
                    setElementError(
                      "Não foi possível carregar os campos seguros. Recarregue esta página antes de continuar.",
                    )
                  }
                />
                {requiresAcceptance ? (
                  <>
                    {showReferral && referralCode && !config.referral?.identity_ready ? (
                      <Link
                        className="text-sm font-medium text-primary underline"
                        href="/app/profissional/perfil/configurar"
                      >
                        Completar CPF e CRP no cadastro
                      </Link>
                    ) : null}
                    <CheckboxController
                      field="checkbox"
                      control={referralForm.hook.control}
                      name="accepted"
                      disabled={busy}
                      checkboxLabel={
                        showReferral && referralCode ? (
                          <>
                            Concordo com as{" "}
                            <a
                              ref={rulesLinkRef}
                              href="/indicacoes/regras"
                              className="font-medium text-primary underline"
                              aria-haspopup="dialog"
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                setRulesOpen(true);
                              }}
                            >
                              regras do programa
                            </a>{" "}
                            e autorizo o cadastro do cartão, com a primeira cobrança somente após os
                            30 dias grátis.
                          </>
                        ) : courtesy ? (
                          "Autorizo a cobrança mensal após o fim da cortesia, na data e no valor informados. Posso cancelar em Minha assinatura."
                        ) : (
                          "Autorizo a assinatura mensal no valor informado e sua renovação automática. Posso cancelar em Minha assinatura."
                        )
                      }
                    />
                  </>
                ) : (
                  <p className="text-sm leading-6 text-muted">
                    O cartão será usado nas próximas cobranças da sua assinatura. A troca não
                    confirma o pagamento de uma pendência.
                  </p>
                )}
              </>
            )}
            {needsCardUpdate ? (
              <Button asChild className="h-12 w-full" variant="outline">
                <Link href="/app/profissional/assinatura/cartao">Atualizar cartão</Link>
              </Button>
            ) : null}
            <Button
              className="h-12 w-full"
              disabled={!stripe || (!actionOnly && (!elements || !ready)) || busy}
              type="submit"
            >
              {busy
                ? "Conferindo..."
                : actionOnly
                  ? "Continuar pagamento"
                  : kind === "payment_method" || courtesy
                    ? "Salvar cartão"
                    : showReferral && referralCode
                      ? "Cadastrar cartão"
                      : "Confirmar assinatura"}
            </Button>
          </>
        ) : (
          <>
            <InlineAlert
              title={
                referralPending
                  ? "Indicação registrada"
                  : state === "failed" || state === "review_required"
                    ? "Confira sua assinatura"
                    : "Verificando confirmação"
              }
            >
              {referralPending
                ? "Seu cartão foi confirmado, sem cobrança. Conclua o cadastro e a validação profissional para iniciar os 30 dias gratuitos."
                : retryable
                  ? "Esta tentativa foi encerrada. Você pode informar outro cartão de crédito para continuar."
                  : "A confirmação ainda precisa ser conferida. Verifique o status e se houve cobrança antes de tentar novamente."}
            </InlineAlert>
            {referralPending ? (
              <div className="grid gap-3">
                <Button asChild variant="outline">
                  <Link href="/app/profissional/assinatura/endereco">
                    Concluir endereço de cobrança
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/app/profissional/cfp">Validar registro profissional</Link>
                </Button>
              </div>
            ) : null}
            <Button
              className="h-12 w-full"
              disabled={busy}
              onClick={() => {
                if (retryable) {
                  if (operation.retryFailed()) {
                    setElementError("");
                    setReady(false);
                  }
                } else {
                  void operation.verify();
                }
              }}
              type="button"
              variant="outline"
            >
              {busy ? "Conferindo..." : retryable ? "Informar outro cartão" : "Verificar status"}
            </Button>
          </>
        )}
        <div className="min-h-6" aria-live="polite">
          {elementError || operation.error ? (
            <InlineAlert variant="error">{elementError || operation.error}</InlineAlert>
          ) : null}
        </div>
      </div>
      <ReferralRulesModal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        returnFocusRef={rulesLinkRef}
      />
    </form>
  );
};

export const StripePaymentForm = (props: Props) => {
  const { config, kind } = props;
  const [unavailable, setUnavailable] = useState(false);
  const stripe = useMemo(
    () =>
      isStripePublishableKey(config.publishable_key) ? stripeForKey(config.publishable_key) : null,
    [config.publishable_key],
  );
  useEffect(() => {
    let cancelled = false;
    void stripe?.then((sdk) => {
      if (!cancelled && !sdk) setUnavailable(true);
    });
    return () => {
      cancelled = true;
    };
  }, [stripe]);
  const options = useMemo<StripeElementsOptions | null>(() => {
    const base = {
      currency: "brl",
      allowedPaymentMethodTypes: ["card"],
      locale: "pt-BR" as const,
      appearance: {
        theme: "stripe" as const,
        variables: {
          borderRadius: "12px",
          colorPrimary:
            typeof document === "undefined"
              ? undefined
              : getComputedStyle(document.documentElement)
                  .getPropertyValue("--lectum-primary")
                  .trim() || undefined,
          fontFamily: "system-ui, sans-serif",
          fontSizeBase: "16px",
        },
      },
    };
    if (kind === "checkout") {
      if (!isStripeBillingQuoteValid(config.quote)) return null;
    }
    return { ...base, mode: "setup" };
  }, [config.quote, kind]);
  if (!stripe || !options || unavailable)
    return (
      <InlineAlert variant="warning">
        Não foi possível abrir o formulário seguro. Recarregue esta página para verificar novamente.
      </InlineAlert>
    );
  return (
    <Elements stripe={stripe} options={options}>
      <PaymentForm {...props} />
    </Elements>
  );
};
