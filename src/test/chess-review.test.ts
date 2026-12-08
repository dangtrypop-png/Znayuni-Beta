import { describe, expect, it } from "vitest";
import { restoreGame } from "@/lib/chess-game";
import { gradeMove, positionComment, reviewedMove } from "@/lib/chess-review";
import { chessCoachSchema } from "@/lib/chess-coach";

describe("position-aware full-game review", () => {
  it("reviews every move of both players in chronological order", () => {
    const moves = ["e4", "e5", "Nf3", "Nc6"];
    const rows = moves.map((san, index) => {
      const before = moves.slice(0, index); const move = restoreGame(before).move(san);
      return reviewedMove(before, move, move.from + move.to, 20, 20);
    });
    expect(rows.map((r) => r.ply)).toEqual([1, 2, 3, 4]);
    expect(rows.map((r) => r.color)).toEqual(["w", "b", "w", "b"]);
    expect(moves).toEqual(["e4", "e5", "Nf3", "Nc6"]);
  });
  it("measures loss from the mover's perspective for black", () => {
    const move = restoreGame(["e4"]).move("e5");
    expect(reviewedMove(["e4"], move, "c7c5", 0, 300).grade).toBe("blunder");
    expect(reviewedMove(["e4"], move, "c7c5", 0, -300).loss).toBe(0);
  });
  it("recognizes the engine's best move even with search noise", () => {
    const move = restoreGame([]).move("e4");
    expect(reviewedMove([], move, "e2e4", 50, -20).grade).toBe("best");
    expect(gradeMove(120, false)).toBe("mistake");
    expect(gradeMove(250, false)).toBe("blunder");
  });
  it("recognizes a real mating position instead of generic praise", () => {
    const before = ["f3", "e5", "g4"]; const move = restoreGame(before).move("Qh4#");
    expect(restoreGame([...before, move.san]).isCheckmate()).toBe(true);
    expect(positionComment(before, move)).toContain("Мат!");
  });
  it("identifies legal capture replies on the moved piece", () => {
    const before = ["e4", "e5"]; const move = restoreGame(before).move("Qh5");
    const row = reviewedMove(before, move, "g1f3", 30, 30);
    expect(row.comment).not.toContain("можно взять следующим ходом");
    const vulnerable = restoreGame(before).move("Ba6");
    expect(positionComment(before, vulnerable)).toContain("bxa6");
  });
  it("rejects invalid AI move and oversized histories before generation", () => {
    const input = { moves: ["e4"], ply: 1, best: "e2e4", loss: 0, teacher: "yuni" };
    expect(chessCoachSchema.safeParse(input).success).toBe(true);
    expect(chessCoachSchema.safeParse({ ...input, best: "e2e9" }).success).toBe(false);
    expect(chessCoachSchema.safeParse({ ...input, moves: Array(601).fill("e4") }).success).toBe(false);
  });
});