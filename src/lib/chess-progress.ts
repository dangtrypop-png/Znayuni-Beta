import pawn from "@/assets/chess/pawn.png.asset.json";
import knight from "@/assets/chess/knight.png.asset.json";
import bishop from "@/assets/chess/bishop.png.asset.json";
import rook from "@/assets/chess/rook.png.asset.json";
import queen from "@/assets/chess/queen.png.asset.json";
import king from "@/assets/chess/king.png.asset.json";

export const CHESS_STICKER_WINS = 10;
export const CHESS_LEVELS = [
  { id: "pawn", name: "Начинающий", elo: 300, sticker: "Пешка", art: pawn.url },
  { id: "knight", name: "Сильный начинающий", elo: 800, sticker: "Конь", art: knight.url },
  { id: "bishop", name: "Средний", elo: 1150, sticker: "Слон", art: bishop.url },
  { id: "rook", name: "Сильный средний", elo: 1200, sticker: "Ладья", art: rook.url },
  { id: "queen", name: "Продвинутый", elo: 1300, sticker: "Ферзь", art: queen.url },
  { id: "king", name: "Эксперт", elo: 2100, sticker: "Король", art: king.url },
] as const;
export type ChessLevelId = typeof CHESS_LEVELS[number]["id"];
export type ChessColor = "white" | "black" | "random";
export type ChessStats = { wins: number; losses: number; draws: number };
export type ChessProgress = Record<ChessLevelId, ChessStats>;
export const emptyChessProgress = (): ChessProgress => Object.fromEntries(
  CHESS_LEVELS.map(({ id }) => [id, { wins: 0, losses: 0, draws: 0 }]),
) as ChessProgress;

export function restoreChessProgress(value: unknown): ChessProgress {
  const progress = emptyChessProgress();
  if (!value || typeof value !== "object") return progress;
  for (const { id } of CHESS_LEVELS) {
    const row = (value as Record<string, unknown>)[id];
    if (!row || typeof row !== "object") continue;
    for (const key of ["wins", "losses", "draws"] as const) {
      const count = (row as Record<string, unknown>)[key];
      if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0) progress[id][key] = count;
    }
  }
  return progress;
}
export const chessStickerEarned = (progress: ChessProgress, level: ChessLevelId) => progress[level].wins >= CHESS_STICKER_WINS;