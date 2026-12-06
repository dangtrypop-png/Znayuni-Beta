import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import { pieceNames, restoreGame } from "@/lib/chess-game";

export const PIECE_SLIDE_MS = 380;
export const BOT_PAUSE_MS = 1100;
export const BOT_PREVIEW_MS = 250;
export type ChessMoment = { ply: number; san: string; best: string; better: string; loss: number; explanation: string };
export function keyMoments(moments: ChessMoment[]) {
  return [...moments].sort((a, b) => b.loss - a.loss || a.ply - b.ply).slice(0, 3).sort((a, b) => a.ply - b.ply);
}
export function moveDescription(move: Move) {
  if (move.isKingsideCastle() || move.isQueensideCastle()) return "Рокировка: король уходит в безопасность, ладья включается в игру.";
  if (move.san.includes("#")) return `Мат: ${pieceNames[move.piece]} идёт с ${move.from} на ${move.to}.`;
  if (move.captured) return `${pieceNames[move.piece]} с ${move.from} берёт фигуру на ${move.to}${move.isEnPassant() ? " — взятие на проходе" : ""}.`;
  return `${pieceNames[move.piece]}: ${move.from} → ${move.to}${move.san.includes("+") ? ". Шах королю" : ""}.`;
}
export function explainMoment(before: string[], played: Move, best: string, loss: number) {
  const position = restoreGame(before);
  const better = position.move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] ?? "q" });
  const result = loss >= 250 ? "Этот ход заметно ухудшил позицию." : loss >= 120 ? "Здесь соперник получил преимущество." : loss >= 60 ? "Здесь можно было сыграть точнее." : "Полезный момент: сравним твой план с рекомендацией.";
  let lesson = "Сравни угрозы соперника до и после хода. Не оставляй свои фигуры без защиты.";
  if (better.san.includes("#")) lesson = "Была возможность поставить мат: король соперника не сможет уйти от шаха.";
  else if (better.isKingsideCastle() || better.isQueensideCastle()) lesson = "Рокировка одновременно защищает короля и выводит ладью. Проверь безопасность короля до атаки.";
  else if (better.captured) lesson = "Движок рекомендует взятие. Перед ним проверь ответные взятия и цену обеих фигур.";
  else if (better.san.includes("+")) lesson = "Рекомендуемый ход даёт шах. Сопернику придётся отвечать на угрозу королю.";
  else if ((better.piece === "n" || better.piece === "b") && /[18]/.test(better.from)) lesson = "Развитие лёгкой фигуры вводит её в игру. Сравни, какие поля она контролирует теперь.";
  return { better: better.san, explanation: `${result} Твой ход: ${moveDescription(played)} Альтернатива: ${moveDescription(better)} ${lesson}` };
}
export type BoardPiece = { id: string; square: Square; type: PieceSymbol; color: Color };
// Replay piece identity as well as position: React retains the same piece through movement,
// captures, en passant, castling and promotion, so transform transitions can slide it.
export function boardPieces(moves: string[]): BoardPiece[] {
  const game = new Chess();
  const pieces = new Map<Square, BoardPiece>();
  for (const row of game.board()) for (const p of row) if (p) pieces.set(p.square, { ...p, id: p.square });
  for (const san of moves) {
    const m = game.move(san); const moving = pieces.get(m.from);
    if (!moving) continue;
    pieces.delete(m.from); pieces.delete(m.to);
    if (m.isEnPassant()) pieces.delete(`${m.to[0]}${m.from[1]}` as Square);
    pieces.set(m.to, { ...moving, square: m.to, type: m.promotion ?? moving.type });
    if (m.isKingsideCastle() || m.isQueensideCastle()) {
      const rank = m.from[1]; const from = `${m.isKingsideCastle() ? "h" : "a"}${rank}` as Square;
      const to = `${m.isKingsideCastle() ? "f" : "d"}${rank}` as Square;
      const rook = pieces.get(from); if (rook) { pieces.delete(from); pieces.set(to, { ...rook, square: to }); }
    }
  }
  return [...pieces.values()];
}