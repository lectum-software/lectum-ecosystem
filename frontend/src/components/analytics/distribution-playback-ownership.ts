// A fullscreen player temporarily owns measurement; closing it resumes the inline player.
export function createPlaybackOwnership<T>(observe: (target: T) => () => void) {
  const holders: { target: T }[] = [];
  let detach = () => {};
  let disposed = false;
  const activate = () => {
    detach();
    detach = () => {};
    const holder = holders.at(-1);
    if (holder && !disposed) detach = observe(holder.target);
  };
  return {
    attach(target: T) {
      if (disposed) return () => {};
      const holder = { target };
      holders.push(holder);
      activate();
      return () => {
        const index = holders.indexOf(holder);
        if (index < 0 || disposed) return;
        const active = index === holders.length - 1;
        holders.splice(index, 1);
        if (active) activate();
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      holders.length = 0;
      detach();
      detach = () => {};
    },
  };
}
