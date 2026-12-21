export type StoredThemePreferences = {
  action: "select" | "skip";
  communityIds: string[];
};
const prefix = "lectum:content-themes:v1:";
export const THEME_PREFERENCES_CHANGED = "lectum:content-themes-changed";
const memory = new Map<string, StoredThemePreferences>();
const key = (userId: string | null) => `${prefix}${userId ? `user:${userId}` : "guest"}`;

export const parseStoredThemePreferences = (value: unknown): StoredThemePreferences | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (input.action !== "select" && input.action !== "skip") return null;
  if (!Array.isArray(input.communityIds) || input.communityIds.length > 500) return null;
  if (input.communityIds.some((id) => typeof id !== "string" || !id.length || id.length > 128))
    return null;
  const ids = [...new Set(input.communityIds as string[])];
  if (input.action === "select" ? !ids.length : !!ids.length) return null;
  return { action: input.action, communityIds: ids };
};

export const readLocalThemePreferences = (userId: string | null) => {
  const storageKey = key(userId);
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsed = parseStoredThemePreferences(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    /* Storage may be denied; memory lasts only for this document. */
  }
  return memory.get(storageKey) ?? null;
};

export const rememberThemePreferences = (userId: string | null, value: StoredThemePreferences) => {
  const parsed = parseStoredThemePreferences(value);
  if (!parsed) throw new Error("Invalid theme preference");
  const storageKey = key(userId);
  const existing = readLocalThemePreferences(userId);
  if (parsed.action === "skip" && existing?.action === "select") return existing;
  return persistThemePreferences(storageKey, parsed);
};

function persistThemePreferences(storageKey: string, parsed: StoredThemePreferences) {
  memory.set(storageKey, parsed);
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(parsed));
  } catch {
    /* A denied storage permission must not block browsing. */
  }
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function")
    window.dispatchEvent(new Event(THEME_PREFERENCES_CHANGED));
  return parsed;
}

export async function replaceGuestThemePreferences(
  communityIds: string[],
  assertGuest: () => void,
) {
  const replace = async () => {
    assertGuest();
    const parsed = parseStoredThemePreferences({
      action: communityIds.length ? "select" : "skip",
      communityIds,
    });
    if (!parsed) throw new Error("Invalid theme preference");
    return persistThemePreferences(key(null), parsed);
  };
  if (typeof navigator !== "undefined" && navigator.locks)
    return navigator.locks.request(`${prefix}guest`, replace);
  return replace();
}

export async function addGuestThemeInterest(communityId: string, assertGuest: () => void) {
  const merge = async () => {
    assertGuest();
    const existing = readLocalThemePreferences(null);
    const ids = existing?.action === "select" ? existing.communityIds : [];
    return rememberThemePreferences(null, {
      action: "select",
      communityIds: [...new Set([...ids, communityId])],
    });
  };
  // Re-read inside the lock: another tab may have saved while this one waited.
  if (typeof navigator !== "undefined" && navigator.locks)
    return navigator.locks.request(`${prefix}guest`, merge);
  return merge();
}
