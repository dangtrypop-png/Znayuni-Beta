import { BookOpen, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { gradeLabels, gradeSymbols, type MoveGrade, type ReviewedMove } from "@/lib/chess-review";
import type { Color } from "chess.js";

export function ChessReviewSummary({ moves, color, onStart }: { moves: ReviewedMove[]; color: Color; onStart: () => void }) {
  const grades: MoveGrade[] = ["best", "excellent", "good", "inaccuracy", "mistake", "blunder"];
  const own = moves.filter((m) => m.color === color);
  return <section className="chess-study-summary">
    <h3>Партия в деталях</h3>
    <div className="review-score-chart" aria-label="Оценка позиций: преимущество белых над линией, чёрных под линией">{moves.map((m) => <i key={m.ply} className={`score-column ${m.score >= 0 ? "white-edge" : "black-edge"}`} style={{ ["--score-height" as string]: `${Math.max(2, Math.min(48, Math.abs(m.score) / 15))}%` }} title={`${m.ply}: ${m.san}`}/>)}</div>
    <div className="review-chart-caption"><span>Белые ↑</span><span>Чёрные ↓</span></div>
    <div className="review-grade-table"><div className="review-grade-row heading"><span>Качество ходов</span><b>Ты</b><b>Бот</b></div>{grades.map((grade) => <div key={grade} className="review-grade-row"><span><i className={`move-grade grade-${grade}`}>{gradeSymbols[grade]}</i>{gradeLabels[grade]}</span><b>{own.filter((m) => m.grade === grade).length}</b><b>{moves.filter((m) => m.color !== color && m.grade === grade).length}</b></div>)}</div>
    <Button variant="primary" size="lg" className="w-full" onClick={onStart}><BookOpen size={20}/>Изучить партию<ChevronRight size={20}/></Button>
  </section>;
}