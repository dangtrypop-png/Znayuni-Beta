import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playSfx, setSoundEnabled, sfx, soundSources } from "@/lib/sfx";

const play = vi.fn(() => Promise.resolve());
const pause = vi.fn();
const vibrate = vi.fn();

describe("uploaded sounds and reaction setting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setSoundEnabled(true);
    vi.stubGlobal("Audio", class {
      volume = 1;
      currentTime = 0;
      play = play;
      pause = pause;
      addEventListener = vi.fn();
      cloneNode() { return this; }
    });
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
  });
  afterEach(() => { setSoundEnabled(false); vi.unstubAllGlobals(); });

  it("uses all eight supplied clips", () => {
    expect(Object.keys(soundSources)).toEqual(["correct", "wrong", "page", "tap", "select", "result", "streak", "message"]);
    for (const [name, url] of Object.entries(soundSources)) expect(url).toContain(`/${name}.mp3`);
    sfx.correct(); sfx.wrong(); sfx.page(); sfx.tap(); sfx.select(); sfx.win(); sfx.fire(); sfx.message();
    expect(play).toHaveBeenCalledTimes(8);
  });

  it("disables both sounds and reactions even when a caller passes true", () => {
    setSoundEnabled(false);
    playSfx("correct", true);
    sfx.wrong(); sfx.tap(); sfx.select(); sfx.win(); sfx.fire();
    expect(play).not.toHaveBeenCalled();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("stops a playing clip immediately when muted and allows playback after enabling", () => {
    sfx.page();
    setSoundEnabled(false);
    expect(pause).toHaveBeenCalledTimes(1);
    sfx.page();
    expect(play).toHaveBeenCalledTimes(1);
    setSoundEnabled(true);
    sfx.page();
    expect(play).toHaveBeenCalledTimes(2);
  });
});