import { describe, it, expect } from "vitest";
import { CHESS_LEVELS, chessStickerEarned, emptyChessProgress, restoreChessProgress } from "@/lib/chess-progress";

describe("chess levels and stickers", () => {
  it.each([['pawn', 300], ['knight', 800], ['bishop', 1150], ['rook', 1200], ['queen', 1300], ['king', 2100]])("keeps %s at the requested %i Elo", (id, elo) => {
    expect(CHESS_LEVELS.find((l) => l.id === id)?.elo).toBe(elo);
  });
  it("unlocks a sticker at ten wins on that level only", () => {
    const p = emptyChessProgress();
    p.pawn.wins = 9;
    p.pawn.losses = 20;
    p.pawn.draws = 10;
    expect(chessStickerEarned(p, "pawn")).toBe(false);
    p.pawn.wins = 10;
    expect(chessStickerEarned(p, "pawn")).toBe(true);
    expect(chessStickerEarned(p, "knight")).toBe(false);
  });
  it("restores each level independently and initializes older saves", () => {
    const p = emptyChessProgress();
    p.rook = { wins: 7, losses: 2, draws: 1 };
    expect(restoreChessProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(restoreChessProgress(undefined)).toEqual(emptyChessProgress());
    expect(restoreChessProgress({ pawn: { wins: -1, losses: 1.5, draws: 4 } }).pawn).toEqual({ wins: 0, losses: 0, draws: 4 });
  });
});