"use client";

import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { pricingNotice } from "@/api/req/account/whatsapp-pricing";
import { WhatsAppPricingModal } from "./whatsapp-pricing-modal";
import {
  hasPricingAcknowledgement,
  rememberPricingAcknowledgement,
} from "./whatsapp-pricing-storage";

const PricingContext = createContext<() => Promise<boolean>>(async () => false);
export const useWhatsAppPricingNotice = () => useContext(PricingContext);

export const WhatsAppPricingProvider = ({
  children,
  userId,
  pathname,
  sessionReady,
}: PropsWithChildren<{
  userId: string | null;
  pathname: string | null;
  sessionReady: boolean;
}>) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef<((allowed: boolean) => void) | null>(null);
  const completion = useRef<{ resolve: (allowed: boolean) => void; allowed: boolean } | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const saving = useRef(false);
  const previousPath = useRef(pathname);
  const previousUser = useRef(userId);
  const finish = useCallback(
    (allowed: boolean) => {
      const resolve = pending.current ?? completion.current?.resolve;
      pending.current = null;
      completion.current = null;
      saving.current = false;
      setBusy(false);
      setOpen(false);
      // Let the native dialog close before the next modal chooses its portal host.
      if (open && resolve) completion.current = { resolve, allowed };
      else resolve?.(allowed);
    },
    [open],
  );

  useEffect(() => {
    if (open) return;
    const result = completion.current;
    completion.current = null;
    result?.resolve(result.allowed);
  }, [open]);

  useEffect(
    () => () => {
      pending.current?.(false);
      pending.current = null;
      completion.current?.resolve(false);
      completion.current = null;
    },
    [],
  );
  useLayoutEffect(() => {
    if (previousPath.current !== pathname || previousUser.current !== userId || !sessionReady)
      finish(false);
    previousPath.current = pathname;
    previousUser.current = userId;
  }, [pathname, userId, sessionReady, finish]);

  const request = useCallback((): Promise<boolean> => {
    if (!sessionReady || pending.current || completion.current) return Promise.resolve(false);
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return new Promise((resolve) => {
      pending.current = resolve;
      void (async () => {
        let acknowledged = hasPricingAcknowledgement(userId);
        if (userId) {
          try {
            // A local receipt also retries synchronization after a temporary API outage.
            acknowledged = (await pricingNotice(acknowledged)).acknowledged;
          } catch {
            /* An unavailable account API must still display an unseen notice. */
          }
        }
        if (pending.current !== resolve) return;
        if (acknowledged) {
          rememberPricingAcknowledgement(userId);
          finish(true);
        } else setOpen(true);
      })();
    });
  }, [userId, sessionReady, finish]);

  const confirm = async () => {
    const resolve = pending.current;
    if (!resolve || saving.current) return;
    saving.current = true;
    setBusy(true);
    if (userId) {
      try {
        await pricingNotice(true);
      } catch {
        /* Keep a local receipt and retry on the next contact. */
      }
    }
    if (pending.current !== resolve) return;
    rememberPricingAcknowledgement(userId);
    finish(true);
  };

  return (
    <PricingContext.Provider value={request}>
      {children}
      <WhatsAppPricingModal
        open={open}
        busy={busy}
        onClose={() => finish(false)}
        onConfirm={() => void confirm()}
        returnFocusRef={returnFocusRef}
      />
    </PricingContext.Provider>
  );
};
