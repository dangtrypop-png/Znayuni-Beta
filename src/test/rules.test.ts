import { describe, expect, it } from "vitest";
import { averageScore, gradeOf, nextStreak, xpFor } from "@/lib/rules";

describe("exam rules", () => {
  it("grades 3 questions on a 2–5 scale", () => {
    expect([0, 1, 2, 3].map((c) => gradeOf(c, 3))).toEqual([2, 3, 4, 5]);
  });
  it("gives 40 XP plus 20 per correct answer", () => expect(xpFor(3)).toBe(100));
  it("averages all exam scores", () => expect(averageScore([5, 4, 3])).toBe(4));
});

describe("streak", () => {
  it("grows when last active yesterday", () => expect(nextStreak("2026-10-10", 3, 3, "2026-10-11")).toEqual({ streak: 4, best: 4 }));
  it("resets to 1 after a gap", () => expect(nextStreak("2026-10-08", 3, 5, "2026-10-11")).toEqual({ streak: 1, best: 5 }));
  it("does not grow twice on the same day", () => expect(nextStreak("2026-10-11", 4, 4, "2026-10-11")).toEqual({ streak: 4, best: 4 }));
});
