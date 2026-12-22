type Flow = { stateId: string; previousStateId?: string };
type Storage = {
  read: (key: string) => string | null;
  write: (key: string, value: string) => void;
  remove: (key: string) => void;
  createId: () => string;
};
const valid = (id: string | null): id is string =>
  Boolean(id && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id));

// One instance per document. Storage contains IDs only, never personal evidence.
export function createFeedDocumentFlows(storage: Storage) {
  const flows = new Map<string, Flow>();
  return {
    get(key: string): Flow {
      const current = flows.get(key);
      if (current) return { ...current };
      let previous: string | null = null;
      try {
        previous = storage.read(key);
      } catch {
        // Private browsing still gets a stable in-memory flow.
      }
      const flow: Flow = {
        stateId: storage.createId(),
        ...(valid(previous) ? { previousStateId: previous } : {}),
      };
      flows.set(key, flow);
      try {
        storage.write(key, flow.stateId);
      } catch {
        // Storage failure must not rotate the ID on every remount.
      }
      return { ...flow };
    },
    clear(key: string, stateId: string) {
      if (flows.get(key)?.stateId !== stateId) return;
      flows.delete(key);
      try {
        if (storage.read(key) === stateId) storage.remove(key);
      } catch {
        // The document-local entry has already been invalidated.
      }
    },
  };
}
