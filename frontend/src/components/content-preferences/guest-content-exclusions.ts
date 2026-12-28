export type GuestContentExclusions = {
  hiddenCommunityIds: string[];
  hiddenProfessionalIds: string[];
};
export const GUEST_EXCLUSIONS_KEY = "lectum:content-exclusions:v1:guest";
export const GUEST_EXCLUSIONS_CHANGED = "lectum:content-exclusions-changed";
const empty = (): GuestContentExclusions => ({
  hiddenCommunityIds: [],
  hiddenProfessionalIds: [],
});
let memory = empty();
let memoryOnly = false;
const validIds = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length <= 500 &&
  value.every((id) => typeof id === "string" && id.length > 0 && id.length <= 128);

export function parseGuestContentExclusions(value: unknown): GuestContentExclusions | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  if (!validIds(data.hiddenCommunityIds) || !validIds(data.hiddenProfessionalIds)) return null;
  return {
    hiddenCommunityIds: [...new Set(data.hiddenCommunityIds)],
    hiddenProfessionalIds: [...new Set(data.hiddenProfessionalIds)],
  };
}

export function readGuestContentExclusions(): GuestContentExclusions {
  if (typeof window === "undefined") return empty();
  try {
    const raw = memoryOnly
      ? JSON.stringify(memory)
      : window.localStorage.getItem(GUEST_EXCLUSIONS_KEY);
    try {
      memory = raw ? (parseGuestContentExclusions(JSON.parse(raw)) ?? empty()) : empty();
    } catch {
      memory = empty();
    }
  } catch {
    // Denied storage keeps explicit choices only for this document.
  }
  return {
    hiddenCommunityIds: [...memory.hiddenCommunityIds],
    hiddenProfessionalIds: [...memory.hiddenProfessionalIds],
  };
}

export async function updateGuestContentExclusion(
  kind: "theme" | "professional",
  id: string,
  hidden: boolean,
  assertGuest: () => void,
) {
  if (!validIds([id]) || typeof hidden !== "boolean" || !["theme", "professional"].includes(kind))
    throw new Error("Invalid content preference");
  const update = () => {
    assertGuest();
    const value = readGuestContentExclusions();
    const field = kind === "theme" ? "hiddenCommunityIds" : "hiddenProfessionalIds";
    const ids = new Set(value[field]);
    if (hidden) ids.add(id);
    else ids.delete(id);
    if (ids.size > 500) throw new Error("Content preference limit");
    value[field] = [...ids];
    memory = value;
    try {
      window.localStorage.setItem(GUEST_EXCLUSIONS_KEY, JSON.stringify(value));
      memoryOnly = false;
    } catch {
      memoryOnly = true;
      // Browsing still works if persistent storage is unavailable.
    }
    window.dispatchEvent(new Event(GUEST_EXCLUSIONS_CHANGED));
    return {
      ...value,
      hiddenCommunityIds: [...value.hiddenCommunityIds],
      hiddenProfessionalIds: [...value.hiddenProfessionalIds],
    };
  };
  if (typeof navigator !== "undefined" && navigator.locks)
    return navigator.locks.request(GUEST_EXCLUSIONS_KEY, async () => update());
  return update();
}
