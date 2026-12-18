"use client";

import { ArrowRight, Loader2, MapPin, RefreshCw, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useWatch } from "react-hook-form";
import { toast } from "sonner";
import { usePsychologistBilling } from "@/api/callers/psychologist-billing";
import { getSafeApiErrorMessage } from "@/api/errors";
import type { ProfessionalSubscription } from "@/api/generator/types/billing";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingState } from "@/components/ui/loading-state";
import { useAppSelector } from "@/hooks/redux";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import { billingAddressAccess } from "@/utils/billing-management";
import {
  getPsychologistRegistrationRequirementPath,
  isAdministrativeCourtesySubscription,
  PSYCHOLOGIST_ONBOARDING_PATHS,
} from "@/utils/psychologist-onboarding";
import { getProfileBillingAddress } from "@/utils/upgrade-address";
import { CITY_OPTIONS_BY_STATE } from "../../profile/setup/brazil-cities";
import {
  type BillingAddressForm,
  toBillingAddressPayload,
  useBillingAddressForm,
} from "./use-form";

const resolveApiError = (error: unknown) =>
  getSafeApiErrorMessage(error, "Não foi possível salvar o endereço agora.");

const VIACEP_ENDPOINT = "https://viacep.com.br/ws";
const VIACEP_ZIP_PATTERN = /^\d{8}$/;
const AUTOFILLED_ADDRESS_FIELDS = {
  shouldDirty: true,
  shouldValidate: true,
} as const;

type ViaCepAddressResponse = {
  erro?: boolean;
  logradouro?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  localidade?: string | null;
  uf?: string | null;
};

const getViaCepValue = (value?: string | null) => {
  const normalized = value?.trim();
  return normalized || null;
};

const getViaCepState = (value?: string | null) => {
  const normalized = getViaCepValue(value)?.toUpperCase();
  return normalized && /^[A-Z]{2}$/.test(normalized) ? normalized : null;
};

const normalizeLocationOption = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

const getCityValueForState = (state: string | null, city?: string | null) => {
  const normalizedCity = getViaCepValue(city);
  if (!state || !normalizedCity) return null;

  const cityOption = (CITY_OPTIONS_BY_STATE[state] ?? []).find(
    (option) =>
      normalizeLocationOption(String(option.value)) === normalizeLocationOption(normalizedCity),
  );

  return cityOption ? String(cityOption.value) : null;
};

const isActiveProfessional = (subscription?: ProfessionalSubscription | null) =>
  subscription?.plan?.slug === "profissional" && hasSubscriptionBenefits(subscription);

const shouldLeavePaidAddressStep = (subscription?: ProfessionalSubscription | null) =>
  !subscription ||
  (subscription.status === "cancelada" && !hasSubscriptionBenefits(subscription)) ||
  (subscription.status === "ativa" && subscription.plan?.slug === "gratuito");

const AddressHeader = ({ maintenanceOnly }: { maintenanceOnly: boolean }) => (
  <header className="text-center">
    <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-primary-soft text-primary">
      <MapPin className="h-10 w-10" aria-hidden="true" />
    </div>
    <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-primary">
      Endereço de faturamento
    </p>
    <h1 className="mt-3 text-2xl font-bold leading-tight text-foreground md:text-3xl">
      {maintenanceOnly ? "Atualize seu endereço fiscal" : "Complete os dados da sua assinatura"}
    </h1>
    <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-muted">
      {maintenanceOnly
        ? "Atualize os dados usados nas notas de pagamentos anteriores. Isso não reativa a assinatura nem concede benefícios."
        : "Informe seu endereço comercial para faturamento."}
    </p>
  </header>
);

export const ProfessionalBillingAddressLogic = () => {
  const router = useRouter();
  const user = useAppSelector((state) => state.user);
  const billingAddressForm = useBillingAddressForm();
  const { control, getValues, setValue } = billingAddressForm.hook;
  const zip = useWatch({ control, name: "zip" });
  const state = useWatch({ control, name: "state" });
  const previousStateRef = useRef<string | undefined>(undefined);
  const AddressForm = billingAddressForm.Form;
  const prefilledRef = useRef(false);
  const { reset } = billingAddressForm.hook;

  useEffect(() => {
    if (prefilledRef.current || !user?.psychologist_profile) return;
    prefilledRef.current = true;
    const address = getProfileBillingAddress(user.psychologist_profile);
    reset({ ...address, complement: address.complement ?? "" });
  }, [reset, user]);

  const billing = usePsychologistBilling({
    callbacks: {
      address: {
        onSuccess: (data) => {
          toast.success("Endereço de faturamento salvo");
          router.replace(
            data.next_path === "/app/profissional/cfp"
              ? "/app/profissional/cfp"
              : maintenanceOnly || data.next_path === "/app/profissional/assinatura"
                ? "/app/profissional/assinatura"
                : PSYCHOLOGIST_ONBOARDING_PATHS.completion,
          );
        },
        onError: (error) => toast.error(resolveApiError(error)),
      },
    },
  });

  const current = billing.current.data?.current ?? null;
  const activeProfessional = isActiveProfessional(current);
  const activeCourtesy = isAdministrativeCourtesySubscription(current);
  const { editable, maintenanceOnly } = billingAddressAccess(
    billing.current.data,
    activeProfessional,
    activeCourtesy,
  );
  const currentIsError = billing.current.isError;
  const userWithCurrentSubscription =
    user && current && hasSubscriptionBenefits(current) && user.psychologist_profile
      ? {
          ...user,
          psychologist_profile: {
            ...user.psychologist_profile,
            subscriptions: [current],
          },
        }
      : user;
  const courtesyRedirectPath = user
    ? (getPsychologistRegistrationRequirementPath(user) ?? "/app/profissional/assinatura")
    : null;
  const freeFallbackRedirectPath = userWithCurrentSubscription
    ? (getPsychologistRegistrationRequirementPath(userWithCurrentSubscription) ??
      "/app/profissional/assinatura")
    : PSYCHOLOGIST_ONBOARDING_PATHS.plans;
  // A stale cache entry may predate the maintenance capability. Wait for the
  // authoritative response before redirecting a canceled/free subscriber away.
  const isLoading = billing.current.isPending || billing.current.isFetching;

  useEffect(() => {
    if (isLoading || currentIsError || !activeCourtesy || editable || !courtesyRedirectPath) return;

    router.replace(courtesyRedirectPath);
  }, [activeCourtesy, editable, courtesyRedirectPath, currentIsError, isLoading, router]);

  useEffect(() => {
    if (isLoading || currentIsError || editable) return;
    if (!shouldLeavePaidAddressStep(current)) return;

    router.replace(freeFallbackRedirectPath);
  }, [editable, current, currentIsError, freeFallbackRedirectPath, isLoading, router]);

  useEffect(() => {
    const currentState = typeof state === "string" ? state : "";
    const previousState = previousStateRef.current;
    previousStateRef.current = currentState;

    if (previousState === undefined || previousState === currentState) {
      return;
    }

    const currentCity = getValues("city");
    if (!currentCity) return;

    const cityBelongsToState = (CITY_OPTIONS_BY_STATE[currentState] ?? []).some(
      (option) => String(option.value) === currentCity,
    );

    if (!cityBelongsToState) {
      setValue("city", "", AUTOFILLED_ADDRESS_FIELDS);
    }
  }, [getValues, setValue, state]);

  useEffect(() => {
    const normalizedZip = typeof zip === "string" ? zip.replace(/\D/g, "") : "";
    if (!VIACEP_ZIP_PATTERN.test(normalizedZip)) {
      return;
    }

    const controller = new AbortController();

    const applyAutofilledValue = (
      name: "street" | "complement" | "district" | "city" | "state",
      value: string | null,
    ) => {
      if (!value || getValues(name)?.trim()) return;

      setValue(name, value, AUTOFILLED_ADDRESS_FIELDS);
    };

    const autofillAddress = async () => {
      try {
        const response = await fetch(`${VIACEP_ENDPOINT}/${normalizedZip}/json/`, {
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: controller.signal,
        });

        if (!response.ok) return;

        const data = (await response.json()) as ViaCepAddressResponse;
        if (controller.signal.aborted || data.erro) return;
        if (getValues("zip") !== normalizedZip) return;

        const nextState = getViaCepState(data.uf);
        applyAutofilledValue("street", getViaCepValue(data.logradouro));
        applyAutofilledValue("complement", getViaCepValue(data.complemento));
        applyAutofilledValue("district", getViaCepValue(data.bairro));
        applyAutofilledValue("state", nextState);
        applyAutofilledValue("city", getCityValueForState(nextState, data.localidade));
      } catch {
        // A consulta por CEP é apenas conveniência: em falha, os campos permanecem editáveis.
      }
    };

    void autofillAddress();

    return () => {
      controller.abort();
    };
  }, [getValues, setValue, zip]);

  const submitAddress = billingAddressForm.hook.handleSubmit((values: BillingAddressForm) => {
    billing.address.mutate(toBillingAddressPayload(values));
  });

  const syncSubscriptionStatus = async () => {
    try {
      await billing.sync.mutateAsync();
      await billing.current.refetch();
      toast.success("Status da assinatura atualizado");
    } catch {
      // handleReq já exibe o erro público sanitizado.
    }
  };

  return (
    <PrivateTemplate showHeader={false}>
      <section className="mx-auto grid w-full max-w-[430px] gap-5 md:max-w-3xl">
        <div className="rounded-[var(--lectum-card-radius)] border border-border bg-surface px-5 py-7 shadow-[var(--lectum-shadow-soft)] md:px-8">
          <AddressHeader maintenanceOnly={maintenanceOnly} />

          {isLoading ? (
            <div className="mt-8">
              <LoadingState label="Verificando sua assinatura" />
            </div>
          ) : null}

          {currentIsError ? (
            <InlineAlert
              className="mt-8"
              title="Não foi possível verificar a assinatura"
              variant="error"
            >
              {resolveApiError(billing.current.error)}
            </InlineAlert>
          ) : null}

          {!isLoading && !currentIsError && !editable && !shouldLeavePaidAddressStep(current) ? (
            <div className="mt-8">
              <EmptyState
                description="A assinatura profissional ainda não está ativa. Conclua o checkout e aguarde a confirmação do pagamento antes de salvar o endereço."
                icon={ShieldCheck}
                title="Assinatura ainda não confirmada"
              />
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <Button asChild className="h-12 rounded-full" variant="outline">
                  <Link href={PSYCHOLOGIST_ONBOARDING_PATHS.checkout}>Voltar ao checkout</Link>
                </Button>
                <Button
                  className="h-12 rounded-full"
                  disabled={billing.sync.isPending}
                  onClick={syncSubscriptionStatus}
                  type="button"
                >
                  {billing.sync.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  Atualizar status
                </Button>
              </div>
            </div>
          ) : null}

          {!isLoading && !currentIsError && editable ? (
            activeCourtesy && !maintenanceOnly ? (
              <div className="mt-8">
                <LoadingState label="Redirecionando para sua próxima etapa" />
              </div>
            ) : (
              <AddressForm
                className="lectum-profile-fields mt-6 grid gap-1 md:grid-cols-2 md:gap-x-4"
                {...billingAddressForm.formProps}
                onSubmit={submitAddress}
              >
                <Button
                  className="mt-3 h-14 w-full rounded-full text-base md:col-span-2"
                  disabled={billing.address.isPending}
                  type="submit"
                >
                  {maintenanceOnly ? "Salvar endereço fiscal" : "Salvar e continuar"}
                  {billing.address.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              </AddressForm>
            )
          ) : null}
        </div>
      </section>
    </PrivateTemplate>
  );
};

import { hasSubscriptionBenefits } from "@/utils/subscription-period";
