import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PAGE_TURN_MS, useBookNavigation } from "@/hooks/use-book-navigation";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("Book navigation", () => {
  it("keeps the outgoing page for 600ms and ignores repeated navigation", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useBookNavigation<string>("home"));
    act(() => { result.current.go("chat"); result.current.go("settings"); });
    expect(result.current.screen).toBe("chat");
    expect(result.current.turn).toEqual({ from: "home", direction: "forward" });
    act(() => vi.advanceTimersByTime(599));
    expect(result.current.turn?.from).toBe("home");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.turn).toBeNull();
  });

  it("returns to the actual previous page", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useBookNavigation<string>("home"));
    act(() => result.current.go("profile"));
    act(() => vi.advanceTimersByTime(PAGE_TURN_MS));
    act(() => result.current.go("exam"));
    act(() => vi.advanceTimersByTime(PAGE_TURN_MS));
    act(() => result.current.go("history", "back"));
    expect(result.current.screen).toBe("profile");
    expect(result.current.turn?.direction).toBe("back");
  });

  it("changes instantly with reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() } as unknown as MediaQueryList);
    const { result } = renderHook(() => useBookNavigation<string>("home"));
    act(() => result.current.go("chat"));
    expect(result.current.screen).toBe("chat");
    expect(result.current.turn).toBeNull();
  });
});