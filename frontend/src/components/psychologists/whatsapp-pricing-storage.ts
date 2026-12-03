const PREFIX = "lectum:whatsapp-pricing:v1:";
const confirmed = new Set<string>();
export const pricingStorageKey = (userId: string | null) =>
  `${PREFIX}${userId ? `user:${userId}` : "guest"}`;
export const hasPricingAcknowledgement = (userId: string | null) => {
  const key = pricingStorageKey(userId);
  if (confirmed.has(key)) return true;
  try {
    return window.localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
};
export const rememberPricingAcknowledgement = (userId: string | null) => {
  const key = pricingStorageKey(userId);
  confirmed.add(key);
  try {
    window.localStorage.setItem(key, "true");
  } catch {
    /* Session-only fallback when storage is blocked. */
  }
};
