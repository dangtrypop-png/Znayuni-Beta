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

export const sfx = {
  tap() { tone(520, 0, 0.06, "triangle", 0.06); buzz(8); },
  page() { noise(0, 0.22, 0.07, 2400); noise(0.05, 0.16, 0.05, 1200); },
  correct() { tone(660, 0, 0.12, "triangle"); tone(990, 0.09, 0.22, "triangle"); buzz(15); },
  wrong() { tone(220, 0, 0.22, "square", 0.05, 150); buzz([30, 40, 30]); },
  fire() { noise(0, 0.6, 0.1, 700); tone(300, 0.1, 0.5, "sawtooth", 0.03, 600); buzz(40); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.25, "triangle", 0.1)); buzz([20, 50, 20]); },
};
