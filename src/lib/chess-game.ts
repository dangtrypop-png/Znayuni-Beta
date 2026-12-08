import { Chess, type Color, type Move } from "chess.js";
import { nextStreak } from "@/lib/rules";
import { withBadges, type Progress } from "@/lib/progress";
import type { ChessMoment, ReviewedMove } from "@/lib/chess-review";
import type { ChessLevelId, ChessProgress } from "@/lib/chess-progress";

export type ChessOutcome = "wins" | "losses" | "draws";
export type ChessSession = { id: string; level: ChessLevelId; color: Color; moves: string[]; resigned: boolean; recorded: boolean; review?: ChessMoment[]; moveReview?: ReviewedMove[]; coachNotes?: Record<string, string> };
export function restoreGame(moves: string[]) {
  const game = new Chess();
  for (const move of moves) game.move(move);
  return game;
}
export function gameOutcome(game: Chess, color: Color, resigned = false): ChessOutcome | null {
  if (resigned) return "losses";
  if (game.isCheckmate()) return game.turn() === color ? "losses" : "wins";
  if (game.isDraw()) return "draws";
  return null;
}
export function recordChessOutcome(stats: ChessProgress, progress: Progress, level: ChessLevelId, outcome: ChessOutcome, today: string) {
  const streak = nextStreak(progress.last || null, progress.streak, progress.maxStreak, today);
  return {
    stats: { ...stats, [level]: { ...stats[level], [outcome]: stats[level][outcome] + 1 } },
    progress: withBadges({ ...progress, last: today, streak: streak.streak, maxStreak: streak.best }).next,
  };
}
export const pieceNames = { p: "пешка", n: "конь", b: "слон", r: "ладья", q: "ферзь", k: "король" } as const;
export const uciMove = (move: Move) => move.from + move.to + (move.promotion ?? "");
export const ENGINE_LEVELS = {
  pawn: { skill: 0, depth: 1, time: 150, random: .65, elo: 300 },
  knight: { skill: 2, depth: 3, time: 220, random: .25, elo: 800 },
  bishop: { skill: 4, depth: 5, time: 300, random: .1, elo: 1150 },
  rook: { skill: 5, depth: 7, time: 400, random: .06, elo: 1200 },
  queen: { skill: 7, depth: 9, time: 550, random: 0, elo: 1300 },
  king: { skill: 16, depth: 16, time: 1000, random: 0, elo: 2100 },
} as const;
export function moveQuality(loss: number) {
  if (loss < 15) return { label: "Отличный ход!", mood: "happy" as const };
  if (loss < 60) return { label: "Хороший ход.", mood: "happy" as const };
  if (loss < 120) return { label: "Небольшая неточность.", mood: "listen" as const };
  if (loss < 250) return { label: "Ошибка. Не спеши!", mood: "sad" as const };
  return { label: "Зевок. Посмотрим, что упустили.", mood: "sad" as const };
}