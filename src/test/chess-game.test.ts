import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { ENGINE_LEVELS, gameOutcome, recordChessOutcome, restoreGame } from "@/lib/chess-game";
import { emptyChessProgress } from "@/lib/chess-progress";
import { emptyProgress } from "@/lib/progress";

describe("chess rules and rewards", () => {
  it("restores moves and rejects an illegal move", () => {
    const game = restoreGame(["e4", "e5", "Nf3"]);
    expect(game.turn()).toBe("b");
    expect(() => game.move({ from: "e8", to: "e4" })).toThrow();
  });
  it("permits castling", () => {
    const game = new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    expect(game.move("O-O").san).toBe("O-O");
    expect(game.get("f1")?.type).toBe("r");
  });
  it("supports en passant", () => {
    const game = restoreGame(["e4", "a6", "e5", "d5"]);
    expect(game.move("exd6").isEnPassant()).toBe(true);
    expect(game.get("d5")).toBeUndefined();
  });
  it("allows choosing a knight on promotion", () => {
    const game = new Chess("7k/P7/8/8/8/8/8/7K w - - 0 1");
    game.move({ from: "a7", to: "a8", promotion: "n" });
    expect(game.get("a8")?.type).toBe("n");
  });
  it("recognizes checkmate for both sides", () => {
    const game = restoreGame(["f3", "e5", "g4", "Qh4#"]);
    expect(gameOutcome(game, "w")).toBe("losses");
    expect(gameOutcome(game, "b")).toBe("wins");
  });
  it("recognizes stalemate", () => {
    expect(gameOutcome(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"), "w")).toBe("draws");
  });
  it("recognizes repetition from saved history", () => {
    expect(gameOutcome(restoreGame(["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"]), "w")).toBe("draws");
  });
  it("recognizes the fifty-move rule", () => {
    const game = new Chess("7k/8/8/8/8/8/R7/K7 w - - 100 51");
    expect(game.isDrawByFiftyMoves()).toBe(true);
    expect(gameOutcome(game, "w")).toBe("draws");
  });
  it("records resignation as a loss", () => {
    expect(gameOutcome(new Chess(), "w", true)).toBe("losses");
  });
  it("awards no XP for a win and counts the game toward the streak", () => {
    const old = { ...emptyProgress, xp: 250, last: "2026-12-02", streak: 3, maxStreak: 3 };
    const next = recordChessOutcome(emptyChessProgress(), old, "pawn", "wins", "2026-12-03");
    expect(next.progress.xp).toBe(250);
    expect(next.progress.streak).toBe(4);
    expect(next.stats.pawn).toEqual({ wins: 1, losses: 0, draws: 0 });
    expect(next.stats.king.wins).toBe(0);
  });
  it("does not increment the streak twice on the same day", () => {
    const next = recordChessOutcome(emptyChessProgress(), { ...emptyProgress, last: "2026-12-03", streak: 4 }, "king", "draws", "2026-12-03");
    expect(next.progress.streak).toBe(4);
    expect(next.stats.king.draws).toBe(1);
  });
  it("uses weaker searches and more random inaccuracies for beginners", () => {
    expect(ENGINE_LEVELS.pawn.random).toBe(.65);
    expect(ENGINE_LEVELS.pawn.depth).toBe(1);
    expect(ENGINE_LEVELS.king.elo).toBe(2100);
    expect(ENGINE_LEVELS.king.random).toBe(0);
  });
});