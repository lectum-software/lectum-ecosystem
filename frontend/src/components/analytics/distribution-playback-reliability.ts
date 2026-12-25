type Player = EventTarget & { readyState: number; error: unknown };

// Playback failures must not be interpreted as a lack of interest.
export function createPlaybackReliability(hasEvidence: () => boolean) {
  let failed = false;
  let ready = false;
  let current: Player | null = null;
  return {
    read() {
      return (
        hasEvidence() && !failed && (current ? current.readyState >= 3 && !current.error : ready)
      );
    },
    bind(video: Player) {
      current = video;
      ready = video.readyState >= 3 && !video.error;
      if (video.error) failed = true;
      const fail = () => {
        failed = true;
      };
      const waiting = () => {
        if (hasEvidence()) failed = true;
      };
      video.addEventListener("error", fail);
      video.addEventListener("waiting", waiting);
      video.addEventListener("stalled", waiting);
      return () => {
        ready = video.readyState >= 3 && !video.error;
        if (video.error) failed = true;
        if (current === video) current = null;
        video.removeEventListener("error", fail);
        video.removeEventListener("waiting", waiting);
        video.removeEventListener("stalled", waiting);
      };
    },
  };
}

// Older servers reject the optional field; keep their existing closure flow.
export async function sendCompatibleClosure(
  send: (body: Record<string, unknown>) => Promise<Response>,
  body: Record<string, unknown>,
  reliable: boolean,
  permitted: () => boolean = () => true,
) {
  if (!permitted()) return new Response(null, { status: 403 });
  const response = await send({ ...body, playback_reliable: reliable });
  return response.status === 400 && permitted() ? send(body) : response;
}
