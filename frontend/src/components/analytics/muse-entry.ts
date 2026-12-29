export type MuseClickIds = { gclid: boolean; gbraid: boolean; wbraid: boolean; fbclid: boolean };
const key = "lectum:muse:session-entry:v1";
type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export function observeMuseEntry(
  storage: StoragePort | null,
  sessionId: string,
  search: string,
  first: boolean,
  allowed: boolean,
) {
  if (!storage) return;
  try {
    if (!allowed) {
      storage.removeItem(key);
      return;
    }
    if (!first) return;
    const p = new URLSearchParams(search);
    storage.setItem(
      key,
      JSON.stringify({
        sessionId,
        observedAt: Date.now(),
        clickIds: {
          gclid: p.has("gclid"),
          gbraid: p.has("gbraid"),
          wbraid: p.has("wbraid"),
          fbclid: p.has("fbclid"),
        },
      }),
    );
  } catch {
    /* Storage unavailability means unknown. */
  }
}
export function readMuseEntry(
  storage: StoragePort | null,
  sessionId: string,
  permissionSince = 0,
): MuseClickIds | null {
  try {
    const row = JSON.parse(storage?.getItem(key) ?? "null");
    if (
      !row ||
      row.sessionId !== sessionId ||
      !Number.isFinite(row.observedAt) ||
      row.observedAt > Date.now() ||
      row.observedAt < permissionSince ||
      Date.now() - row.observedAt > 86400000
    )
      return null;
    const result: Partial<MuseClickIds> = {};
    for (const name of ["gclid", "gbraid", "wbraid", "fbclid"] as const) {
      if (typeof row.clickIds?.[name] !== "boolean") return null;
      result[name] = row.clickIds[name];
    }
    return result as MuseClickIds;
  } catch {
    return null;
  }
}
