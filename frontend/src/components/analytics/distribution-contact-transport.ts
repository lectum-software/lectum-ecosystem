export type DistributionContactSource = {
  exposureId?: string;
  fromProfile?: boolean;
};
export type DistributionContactFields = {
  distribution_exposure_id?: string;
  distribution_from_profile?: true;
};
export type ProfileEntryContext = {
  scope: string;
  visitor_id: string;
  session_id: string;
};

type Options = {
  context: () => ProfileEntryContext | null;
  send: (
    body: {
      eventId: string;
      exposureId: string;
      visitor_id: string;
      session_id: string;
      measurement_allowed: true;
    },
    signal: AbortSignal,
  ) => Promise<unknown>;
  uuid: () => string;
  timeoutMs?: number;
};

const sameContext = (left: ProfileEntryContext, right: ProfileEntryContext | null) =>
  right !== null &&
  left.scope === right.scope &&
  left.visitor_id === right.visitor_id &&
  left.session_id === right.session_id;
const validExposure = (id?: string) => Boolean(id && id.length <= 128);

// In-memory only: navigation never waits, and a subsequent contact waits at most the request deadline.
export function createDistributionContactTransport({
  context,
  send,
  uuid,
  timeoutMs = 1500,
}: Options) {
  const pending = new Map<
    string,
    { identity: ProfileEntryContext; exposureId: string; promise: Promise<void> }
  >();
  return {
    profileEntry(professionalId: string, exposureId?: string) {
      if (!professionalId || !validExposure(exposureId)) return;
      const identity = context();
      if (!identity) return;
      const previous = pending.get(professionalId);
      if (
        previous &&
        previous.exposureId === exposureId &&
        sameContext(previous.identity, identity)
      )
        return;
      if (pending.size >= 20) return;
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout>;
      const deadline = new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          controller.abort();
          resolve();
        }, timeoutMs);
      });
      const request = Promise.resolve()
        .then(async () => {
          if (!sameContext(identity, context())) return;
          await send(
            {
              eventId: uuid(),
              exposureId: exposureId as string,
              visitor_id: identity.visitor_id,
              session_id: identity.session_id,
              measurement_allowed: true,
            },
            controller.signal,
          );
        })
        .catch(() => {});
      const promise = Promise.race([request, deadline]).then(() => {
        clearTimeout(timer);
        if (pending.get(professionalId)?.promise === promise) pending.delete(professionalId);
      });
      pending.set(professionalId, { identity, exposureId: exposureId as string, promise });
    },
    async contact(
      professionalId: string,
      confirmed: boolean,
      source: DistributionContactSource = {},
    ): Promise<DistributionContactFields> {
      if (!confirmed || (source.exposureId && source.fromProfile)) return {};
      const identity = context();
      if (!identity) return {};
      if (source.fromProfile) {
        const entry = pending.get(professionalId);
        if (entry && sameContext(entry.identity, identity)) await entry.promise;
      }
      if (!sameContext(identity, context())) return {};
      if (source.fromProfile) return { distribution_from_profile: true };
      return validExposure(source.exposureId)
        ? { distribution_exposure_id: source.exposureId }
        : {};
    },
  };
}
