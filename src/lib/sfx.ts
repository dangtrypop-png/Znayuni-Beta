// Лёгкие звуки через Web Audio — без аудиофайлов. Вызывать только из обработчиков/эффектов.
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) { enabled = v; }

function audio() {
  if (!enabled || typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", vol = 0.12, slideTo?: number) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}

function noise(start: number, dur: number, vol = 0.08, freq = 1800) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + start;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.7;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination); src.start(t);
}

function buzz(ms: number | number[]) { if (enabled && typeof navigator !== "undefined") navigator.vibrate?.(ms); }

// Мягкий «деревянный» тон: синус + тихий обертон, быстрое затухание, без резких волн.
function pluck(freq: number, start: number, dur = 0.35, vol = 0.07) {
  tone(freq, start, dur, "sine", vol);
  tone(freq * 2, start, dur * 0.5, "sine", vol * 0.25);
}

export const sfx = {
  tap() { tone(880, 0, 0.04, "sine", 0.025); buzz(6); },
  page() { noise(0, 0.18, 0.018, 900); },
  correct() { pluck(784, 0, 0.3); pluck(1175, 0.08, 0.4); buzz(12); },
  wrong() { pluck(330, 0, 0.3, 0.06); pluck(262, 0.1, 0.4, 0.05); buzz(25); },
  fire() { noise(0, 0.5, 0.025, 500); pluck(523, 0.15, 0.4, 0.05); pluck(784, 0.3, 0.5, 0.05); buzz(30); },
  win() { [523, 659, 784, 1047].forEach((f, i) => pluck(f, i * 0.12, 0.5, 0.06)); buzz([15, 40, 15]); },
};
