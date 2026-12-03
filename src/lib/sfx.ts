// Legacy names preserve existing handlers and the versioned reaction preference.
// This helper provides haptics only; it never creates or plays audio.
let enabled = true;
let sequence = 0;
export const soundSequence = () => sequence;
export function setSoundEnabled(value: boolean) { enabled = value; }

function reaction(duration?: number | number[]) {
  sequence += 1;
  if (duration !== undefined && enabled && typeof navigator !== "undefined") navigator.vibrate?.(duration);
}

export const sfx = {
  tap() { reaction(6); },
  page() { reaction(); },
  select() { reaction(6); },
  correct() { reaction(12); },
  wrong() { reaction(25); },
  fire() { reaction(30); },
  win() { reaction([15, 40, 15]); },
  message() { reaction(); },
};
