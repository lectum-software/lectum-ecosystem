import { VISITOR_ID_KEY } from "@/components/analytics/storage";
import { ANALYTICS_SESSION_READY_EVENT } from "@/utils/analytics-session";
import { getBrowserStorage, readStorageItem, writeStorageItem } from "@/utils/browser-storage";

export const LEARNING_RESET_EVENT = "lectum:learning-reset";
const prefix = "lectum:learning-generation:";
const fallback = new Map<string, string>();
const failedWrites = new Set<string>();

export function learningOwner(userId: string | null) {
  if (userId) return `u:${userId}`;
  const visitor = readStorageItem(getBrowserStorage("localStorage"), VISITOR_ID_KEY);
  return visitor ? `v:${visitor}` : "guest";
}

export function readLearningGeneration(owner: string) {
  if (failedWrites.has(owner)) return fallback.get(owner) ?? "initial";
  const value = readStorageItem(getBrowserStorage("localStorage"), prefix + owner);
  return value && /^[0-9a-f-]{36}$/i.test(value) ? value : (fallback.get(owner) ?? "initial");
}

// Call only after the server confirms reset. Never rotate analytics/contact identity.
export function publishLearningReset(owner: string) {
  const value = crypto.randomUUID();
  fallback.set(owner, value);
  if (writeStorageItem(getBrowserStorage("localStorage"), prefix + owner, value))
    failedWrites.delete(owner);
  else failedWrites.add(owner);
  window.dispatchEvent(new Event(LEARNING_RESET_EVENT));
  return value;
}

export function subscribeLearningGeneration(changed: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(prefix)) {
      if (event.key === null) {
        fallback.clear();
        failedWrites.clear();
      } else {
        const owner = event.key.slice(prefix.length);
        fallback.delete(owner);
        failedWrites.delete(owner);
      }
      changed();
    }
  };
  window.addEventListener("storage", storage);
  window.addEventListener("focus", changed);
  window.addEventListener("pageshow", changed);
  window.addEventListener(LEARNING_RESET_EVENT, changed);
  window.addEventListener(ANALYTICS_SESSION_READY_EVENT, changed);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener("focus", changed);
    window.removeEventListener("pageshow", changed);
    window.removeEventListener(LEARNING_RESET_EVENT, changed);
    window.removeEventListener(ANALYTICS_SESSION_READY_EVENT, changed);
  };
}
