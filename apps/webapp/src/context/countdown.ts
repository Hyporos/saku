// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// A timer that can stop and carry on: the toast's auto-dismiss, held while the person reads it
export interface Countdown {
  pause: () => void;
  resume: () => void;
  cancel: () => void;
}

export const createCountdown = (ms: number, onDone: () => void, now: () => number = Date.now): Countdown => {
  let remaining = ms;
  let startedAt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let done = false;

  const start = () => {
    if (done || timer !== null) return;
    startedAt = now();
    timer = setTimeout(() => {
      timer = null;
      done = true;
      onDone();
    }, remaining);
  };

  start();

  return {
    pause: () => {
      if (timer === null) return;
      clearTimeout(timer);
      timer = null;
      remaining = Math.max(0, remaining - (now() - startedAt));
    },
    resume: start,
    cancel: () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      done = true;
    },
  };
};
