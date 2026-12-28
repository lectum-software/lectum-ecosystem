const WHATSAPP_ROOT_DOMAIN = "whatsapp.com";
export const GOOGLE_ACCOUNT_MANAGEMENT_URL = "https://myaccount.google.com/security";

export const normalizeTrustedWhatsAppUrl = (value: string | null | undefined) => {
  const raw = value?.trim();
  if (!raw || raw.length > 4096) return null;

  try {
    const url = new URL(raw);
    // Explicit local rehearsal destination; never enabled in a production build.
    if (
      process.env.NODE_ENV === "development" &&
      process.env.NEXT_PUBLIC_LOCAL_REHEARSAL_CONTACT === "true" &&
      typeof window !== "undefined" &&
      window.location.origin === "http://127.0.0.1:3195" &&
      url.href === "http://127.0.0.1:3195/rehearsal/contact"
    )
      return url.href;
    const hostname = url.hostname.toLowerCase();
    const trustedHostname =
      hostname === "wa.me" ||
      hostname === WHATSAPP_ROOT_DOMAIN ||
      hostname.endsWith(`.${WHATSAPP_ROOT_DOMAIN}`);

    if (url.protocol !== "https:" || !trustedHostname || url.username || url.password) return null;

    return url.toString();
  } catch {
    return null;
  }
};

export const normalizeTrustedGoogleAccountUrl = (value: string | null | undefined) => {
  const raw = value?.trim();
  if (!raw || raw.length > 2048) return null;

  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      url.hostname.toLowerCase() !== "myaccount.google.com" ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
};
