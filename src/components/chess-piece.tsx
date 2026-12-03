import type { PieceSymbol, Color } from "chess.js";

const shapes: Record<PieceSymbol, React.ReactNode> = {
  p: <><circle cx="24" cy="11" r="6"/><path d="M18 20h12l-3 5 5 12H16l5-12z"/></>,
  r: <><path d="M13 8h6v6h4V8h4v6h4V8h5v13l-5 4v12H17V25l-4-4z"/><path d="M17 21h14"/></>,
  n: <><path d="M15 37c-1-10 5-13 13-16l-9 2-6-4 8-9 1-5 7 5c9 4 9 16 6 27z"/><path d="m15 19 5-1M27 12l1 1"/><path d="M25 24c-5 3-7 7-7 10"/></>,
  b: <><path d="M24 6c-5 6-11 11-8 17l5 4-6 10h18l-6-10 5-4c3-6-3-11-8-17z"/><path d="m24 12-4 8M18 27h12"/><circle cx="24" cy="5" r="2"/></>,
  q: <><path d="m12 14 6 6 6-11 6 11 6-6-5 18H17zM17 32h14l3 5H14z"/><circle cx="12" cy="11" r="3"/><circle cx="24" cy="6" r="3"/><circle cx="36" cy="11" r="3"/></>,
  k: <><path d="M24 4v10M20 8h8M17 29c-5-5-7-10-2-13 4-3 7 0 9 2 2-2 5-5 9-2 5 3 3 8-2 13l2 8H15z"/><path d="M17 29h14"/></>,
};
export function ChessPiece({ type, color }: { type: PieceSymbol; color: Color }) {
  return <svg className={`chess-piece piece-${color}`} viewBox="0 0 48 48" aria-hidden="true" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{shapes[type]}<path d="M12 38h24v5H12z"/></svg>;
}