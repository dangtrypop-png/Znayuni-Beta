import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setSoundEnabled, sfx } from "@/lib/sfx";

const audio = vi.fn();
const play = vi.fn();
const vibrate = vi.fn();

describe("silent reactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setSoundEnabled(true);
    vi.stubGlobal("Audio", audio);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
  });
  afterEach(() => { setSoundEnabled(false); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("never creates or plays audio for any application event", () => {
    Object.values(sfx).forEach((event) => event());
    expect(audio).not.toHaveBeenCalled();
    expect(play).not.toHaveBeenCalled();
    expect(vibrate).toHaveBeenCalledWith(12);
  });

  it("keeps the existing toggle controlling vibration only", () => {
    setSoundEnabled(false);
    Object.values(sfx).forEach((event) => event());
    expect(vibrate).not.toHaveBeenCalled();
    setSoundEnabled(true);
    sfx.tap();
    expect(vibrate).toHaveBeenCalledWith(6);
    expect(audio).not.toHaveBeenCalled();
  });
});
