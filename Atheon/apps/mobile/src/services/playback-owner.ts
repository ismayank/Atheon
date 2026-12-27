export type PlaybackOwner = 'voice' | 'chat' | 'home' | 'clone' | 'other';

export function playbackOwner(release: () => void) {
  let current: { owner: PlaybackOwner; end?: (interrupted?: boolean) => void } | undefined;
  function stop(owner?: PlaybackOwner) {
    if (owner && current?.owner !== owner) return;
    const previous = current;
    current = undefined;
    release();
    previous?.end?.(true);
  }
  function begin(owner: PlaybackOwner, end?: (interrupted?: boolean) => void) {
    stop();
    const turn = { owner, end };
    current = turn;
    return {
      active: () => current === turn,
      finish: () => {
        if (current !== turn) return;
        current = undefined;
        release();
        end?.();
      },
    };
  }
  return { begin, stop };
}
