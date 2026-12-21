export type IdleLockOptions = {
  timeoutMs: number;
  warnMs: number;
  onWarn(secondsLeft: number): void;
  onLock(): void;
  now?: () => number;
};

/** Locks after `timeoutMs` without activity. Ticks once a second; warns during the last `warnMs`. */
export function createIdleLock(opts: IdleLockOptions) {
  const now = opts.now ?? Date.now;
  let last = now();
  let locked = false;

  const timer = setInterval(() => {
    if (locked) return;
    const idle = now() - last;
    if (idle >= opts.timeoutMs) {
      locked = true;
      clearInterval(timer);
      opts.onLock();
    } else if (idle >= opts.timeoutMs - opts.warnMs) {
      opts.onWarn(Math.ceil((opts.timeoutMs - idle) / 1000));
    }
  }, 1000);

  const touch = () => {
    if (!locked) last = now();
  };
  return { touch, extend: touch, stop: () => clearInterval(timer) };
}
