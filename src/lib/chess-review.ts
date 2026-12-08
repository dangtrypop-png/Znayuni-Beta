import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import { pieceNames, restoreGame } from "@/lib/chess-game";

export const PIECE_SLIDE_MS = 380;
export const BOT_PAUSE_MS = 1100;
export const BOT_PREVIEW_MS = 250;
export type ChessMoment = { ply: number; san: string; best: string; better: string; loss: number; explanation: string };
export type MoveGrade = "best" | "excellent" | "good" | "inaccuracy" | "mistake" | "blunder";
export type ReviewedMove = ChessMoment & { color: Color; score: number; grade: MoveGrade; comment: string };
export const gradeLabels: Record<MoveGrade, string> = { best: "Лучший", excellent: "Отличный", good: "Хороший", inaccuracy: "Неточность", mistake: "Ошибка", blunder: "Зевок" };
export const gradeSymbols: Record<MoveGrade, string> = { best: "★", excellent: "!", good: "✓", inaccuracy: "?!", mistake: "?", blunder: "??" };
export function gradeMove(loss: number, isBest: boolean): MoveGrade {
  if (isBest) return "best";
  if (loss < 15) return "excellent";
  if (loss < 60) return "good";
  if (loss < 120) return "inaccuracy";
  if (loss < 250) return "mistake";
  return "blunder";
}
export function scoreLabel(score: number) {
  if (Math.abs(score) >= 100000) return score > 0 ? "Мат белых" : "Мат чёрных";
  return `${score > 0 ? "+" : ""}${(score / 100).toFixed(2).replace(".", ",")}`;
}
// Only describe events verified by chess.js; do not infer a combination from a centipawn loss.
export function positionComment(before: string[], played: Move) {
  const after = restoreGame([...before, played.san]);
  if (after.isCheckmate()) return "Мат! У короля нет ни одного спасения от шаха — партия закончена.";
  if (after.isStalemate()) return "Пат: шаха нет, но легальных ходов тоже нет. Это ничья, даже при лишних фигурах.";
  if (after.isDraw()) return "На доске ничья по правилам. Даже материальный перевес здесь уже не меняет результат.";
  if (played.isKingsideCastle() || played.isQueensideCastle()) return "Король и ладья переместились одним ходом. Теперь ладья ближе к центру; следи за безопасностью короля на новом фланге.";
  const facts: string[] = [];
  if (played.promotion) facts.push(`Пешка дошла до последней горизонтали и превратилась: ${pieceNames[played.promotion]}.`);
  if (played.captured) facts.push(`Взята фигура: ${pieceNames[played.captured]}${played.isEnPassant() ? ". Взятие на проходе: пешка убрана с соседнего поля" : ` на ${played.to}`}.`);
  if (after.isCheck()) facts.push("Шах! Следующий ход обязан защитить короля: уйти, закрыться или взять атакующую фигуру.");
  const captures = after.moves({ verbose: true }).filter((m) => m.to === played.to && m.captured);
  if (captures.length) facts.push(`Фигуру на ${played.to} можно взять следующим ходом (${captures.map((m) => m.san).join(", ")}). Проверь, будет ли выгоден размен.`);
  if (!facts.length && (played.piece === "n" || played.piece === "b") && /[18]/.test(played.from)) facts.push(`Лёгкая фигура вышла с начальной горизонтали на ${played.to}. Это развитие: больше фигур участвует в игре.`);
  if (!facts.length && played.piece === "p" && ["d4", "e4", "d5", "e5"].includes(played.to)) facts.push(`Пешка заняла центральное поле ${played.to}. Центр помогает ограничивать фигуры соперника.`);
  if (!facts.length) {
    const controlled = after.board().flatMap((row) => row.filter((p) => p?.color !== played.color && p && after.isAttacked(p.square, played.color)));
    facts.push(`${pieceNames[played.piece]} перешёл на ${played.to}. ${controlled.length ? `После хода под атакой ${controlled.length} фигур соперника; проверь их защиту перед взятием.` : "Перед следующим ходом сравни шахи, взятия и угрозы обеих сторон."}`);
  }
  return facts.join(" ");
}
export function reviewedMove(before: string[], played: Move, best: string, beforeScore: number, afterScore: number): ReviewedMove {
  const actual = played.from + played.to + (played.promotion ?? "");
  const loss = actual === best ? 0 : Math.max(0, (beforeScore - afterScore) * (played.color === "w" ? 1 : -1));
  return { ply: before.length + 1, san: played.san, best, loss, color: played.color, score: afterScore, grade: gradeMove(loss, actual === best), comment: positionComment(before, played), ...explainMoment(before, played, best, loss) };
}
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