import correctAsset from "@/assets/sounds/correct.mp3.asset.json";
import wrongAsset from "@/assets/sounds/wrong.mp3.asset.json";
import pageAsset from "@/assets/sounds/page.mp3.asset.json";
import tapAsset from "@/assets/sounds/tap.mp3.asset.json";
import selectAsset from "@/assets/sounds/select.mp3.asset.json";
import resultAsset from "@/assets/sounds/result.mp3.asset.json";
import streakAsset from "@/assets/sounds/streak.mp3.asset.json";
import messageAsset from "@/assets/sounds/message.mp3.asset.json";

export const soundSources = {
  correct: correctAsset.url, wrong: wrongAsset.url, page: pageAsset.url,
  tap: tapAsset.url, select: selectAsset.url, result: resultAsset.url,
  streak: streakAsset.url, message: messageAsset.url,
};
export type Sfx = keyof typeof soundSources;
const cache: Partial<Record<Sfx, HTMLAudioElement>> = {};
const active = new Set<HTMLAudioElement>();
let enabled = true;
let sequence = 0;
export const soundSequence = () => sequence;

export function setSoundEnabled(value: boolean) {
  enabled = value;
  if (!value) {
    active.forEach((audio) => { audio.pause(); audio.currentTime = 0; });
    active.clear();
  }
}

export function playSfx(name: Sfx, sound = true, volume = 0.6) {
  sequence += 1;
  if (!enabled || !sound || typeof window === "undefined") return;
  try {
    const base = cache[name] ?? (cache[name] = new Audio(soundSources[name]));
    const audio = base.cloneNode() as HTMLAudioElement;
    audio.volume = Math.min(1, Math.max(0, volume));
    active.add(audio);
    const cleanup = () => active.delete(audio);
    audio.addEventListener("ended", cleanup, { once: true });
    audio.addEventListener("error", cleanup, { once: true });
    void audio.play().catch(cleanup);
  } catch { /* Audio may be unavailable or blocked by the browser. */ }
}

function buzz(duration: number | number[]) {
  if (enabled && typeof navigator !== "undefined") navigator.vibrate?.(duration);
}

export const sfx = {
  tap() { playSfx("tap"); buzz(6); },
  page() { playSfx("page"); },
  select() { playSfx("select"); buzz(6); },
  correct() { playSfx("correct"); buzz(12); },
  wrong() { playSfx("wrong"); buzz(25); },
  fire() { playSfx("streak"); buzz(30); },
  win() { playSfx("result"); buzz([15, 40, 15]); },
  message() { playSfx("message"); },
};
