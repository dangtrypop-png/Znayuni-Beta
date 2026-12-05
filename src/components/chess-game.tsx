import { useEffect, useMemo, useRef, useState } from "react";
import type { Move, PieceSymbol, Square } from "chess.js";
import { ArrowLeft, Flag, Lightbulb, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChessPiece } from "@/components/chess-piece";
import { characterImages, type Mood, type Teacher } from "@/lib/characters";
import { CHESS_LEVELS, CHESS_STICKER_WINS, type ChessProgress } from "@/lib/chess-progress";
import { ENGINE_LEVELS, gameOutcome, moveQuality, pieceNames, restoreGame, uciMove, type ChessOutcome, type ChessSession } from "@/lib/chess-game";
import type { ChessEngine } from "@/lib/chess-engine";

type Review = { san: string; label: string; better: string; loss: number };
const files = "abcdefgh";
const outcomeCopy = { wins: "Победа!", losses: "Партия окончена", draws: "Ничья" };

export function ChessGame({ teacher, session, stats, onChange, onFinish, onExit, onNew }: {
  teacher: Teacher; session: ChessSession; stats: ChessProgress;
  onChange: (session: ChessSession) => void; onFinish: (outcome: ChessOutcome) => void; onExit: () => void; onNew: () => void;
}) {
  const game = useMemo(() => restoreGame(session.moves), [session.moves]);
  const engine = useRef<ChessEngine | null>(null);
  const thinkingFor = useRef("");
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [mood, setMood] = useState<Mood>("wait");
  const [bubble, setBubble] = useState("Твой ход. Я рядом!");
  const [thinking, setThinking] = useState(false);
  const [hint, setHint] = useState<{ fen: string; move: string; step: 1 | 2 } | null>(null);
  const [review, setReview] = useState<Review[]>([]);
  const [error, setError] = useState("");
  const [askResign, setAskResign] = useState(false);
  const level = CHESS_LEVELS.find((l) => l.id === session.level) ?? CHESS_LEVELS[0];
  const outcome = gameOutcome(game, session.color, session.resigned);
  const history = game.history({ verbose: true });
  const last = history.at(-1);
  const legal = selected ? game.moves({ square: selected, verbose: true }) : [];
  const myTurn = game.turn() === session.color && !outcome;
  const ranks = session.color === "w" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const cols = session.color === "w" ? [...files] : [...files].reverse();
  const say = (text: string, next: Mood) => { setBubble(text); setMood(next); };
  const sideScore = (white: number) => white * (session.color === "w" ? 1 : -1);

  useEffect(() => {
    let live = true;
    void import("@/lib/chess-engine").then(({ ChessEngine }) => { if (live) { engine.current = new ChessEngine(); setThinking((v) => v); } });
    return () => { live = false; engine.current?.dispose(); engine.current = null; };
  }, []);

  useEffect(() => {
    if (!outcome) return;
    if (!session.recorded) { onFinish(outcome); onChange({ ...session, recorded: true }); }
    say(outcome === "wins" ? "Ла-ла! Чистая победа!" : outcome === "draws" ? "Крепкая ничья. Достойно!" : "Ничего, разберём и станем сильнее.", outcome === "wins" ? "sing" : outcome === "draws" ? "happy" : "sad");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome]);

  // The bot moves whenever the saved position says it is its turn, including after reloads.
  useEffect(() => {
    if (outcome || game.turn() === session.color || thinkingFor.current === game.fen()) return;
    const fen = game.fen(); thinkingFor.current = fen;
    let cancelled = false;
    const run = async () => {
      for (let i = 0; i < 60 && !engine.current; i++) await new Promise((r) => setTimeout(r, 100));
      if (!engine.current || cancelled) return;
      setThinking(true); say("Хм-м… соперник думает.", "listen"); setError("");
      try {
        const config = ENGINE_LEVELS[session.level];
        const answer = await engine.current.search(fen, session.level);
        if (cancelled) return;
        const moves = game.moves({ verbose: true });
        const randomMove = Math.random() < config.random ? moves[Math.floor(Math.random() * moves.length)] : undefined;
        const chosen = randomMove ? uciMove(randomMove) : answer.best;
        const after = restoreGame(session.moves); after.move({ from: chosen.slice(0, 2), to: chosen.slice(2, 4), promotion: chosen[4] ?? "q" });
        if (cancelled) return;
        const san = after.history().at(-1);
        if (!san) throw new Error("Соперник не сделал ход.");
        onChange({ ...session, moves: [...session.moves, san] });
        say(after.isCheck() ? "Шах! Защищай короля." : "Твой ход.", "wait");
      } catch (e) { if (!cancelled) { thinkingFor.current = ""; setError(e instanceof Error ? e.message : "Соперник не ответил."); say("Ой, соперник споткнулся.", "sad"); } }
      finally { if (!cancelled) setThinking(false); }
    };
    void run();
    return () => { cancelled = true; thinkingFor.current = ""; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.moves.length, outcome, retry]);

  async function play(move: { from: Square; to: Square; promotion?: PieceSymbol }) {
    const fenBefore = game.fen();
    const next = restoreGame(session.moves);
    let made: Move;
    try { made = next.move(move); } catch { return; }
    setSelected(null); setPromotion(null); setHint(null);
    onChange({ ...session, moves: [...session.moves, made.san] });
    if (!engine.current || next.isGameOver()) return;
    try {
      const [after, best] = await Promise.all([engine.current.search(next.fen()), engine.current.search(fenBefore)]);
      const loss = Math.max(0, sideScore(best.score) - sideScore(after.score));
      const quality = moveQuality(loss);
      if (!next.isGameOver()) say(quality.label, quality.mood);
      if (loss >= 120 && best.best && best.best !== uciMove(made)) {
        const bestSan = restoreGame(session.moves).move({ from: best.best.slice(0, 2), to: best.best.slice(2, 4), promotion: best.best[4] ?? "q" }).san;
        setReview((r) => [...r, { san: made.san, label: quality.label, better: bestSan, loss }].sort((a, b) => b.loss - a.loss).slice(0, 3));
      }
    } catch { /* coaching is optional; the game continues */ }
  }

  function tap(square: Square) {
    if (!myTurn || thinking) return;
    const target = legal.find((m) => m.to === square);
    if (selected && target) {
      if (target.promotion) setPromotion({ from: selected, to: square }); else void play({ from: selected, to: square });
      return;
    }
    const piece = game.get(square);
    setSelected(piece?.color === session.color && selected !== square ? square : null);
  }

  async function askHint() {
    if (!myTurn || thinking || !engine.current) return;
    const fen = game.fen();
    if (hint?.fen === fen && hint.step === 1) {
      setHint({ ...hint, step: 2 }); setSelected(hint.move.slice(0, 2) as Square);
      say(`Попробуй ${restoreGame(session.moves).move({ from: hint.move.slice(0, 2), to: hint.move.slice(2, 4), promotion: hint.move[4] ?? "q" }).san}.`, "happy");
      return;
    }
    setThinking(true); say("Сейчас подумаю…", "listen");
    try {
      const answer = await engine.current.search(fen);
      const piece = game.get(answer.best.slice(0, 2) as Square);
      setHint({ fen, move: answer.best, step: 1 });
      say(`Обрати внимание: ${piece ? pieceNames[piece.type] : "фигура"} на ${answer.best.slice(0, 2)}.`, "listen");
    } catch (e) { setError(e instanceof Error ? e.message : "Подсказка не загрузилась."); }
    finally { setThinking(false); }
  }

  function undo() {
    if (outcome || thinking || !session.moves.length) return;
    const replay = restoreGame(session.moves);
    replay.undo(); if (replay.turn() !== session.color) replay.undo();
    onChange({ ...session, moves: replay.history() }); setSelected(null); setHint(null); say("Перепишем этот момент.", "wait");
  }

  const freshSticker = outcome === "wins" && stats[session.level].wins === CHESS_STICKER_WINS;
  return <section className="screen content-screen chess-game">
    <header className="page-header"><Button variant="soft" size="icon" aria-label="К выбору соперника" onClick={onExit}><ArrowLeft/></Button><h1>{level.name}</h1><img className="chess-header-sticker" src={level.art} alt={level.sticker}/></header>
    <main className="chess-play">
      <div className="chess-coach chess-game-coach"><img src={characterImages[teacher][mood]} alt={teacher === "yuni" ? "Юни" : "Рэй"}/><div key={bubble} className="card-bubble pop" role="status">{bubble}</div></div>
      <div className="chess-board-wrap"><div className="chess-board" aria-label="Шахматная доска">
        {ranks.flatMap((rank) => cols.map((file) => {
          const square = `${file}${rank}` as Square; const piece = game.get(square); const move = legal.find((m) => m.to === square);
          const dark = (files.indexOf(file) + rank) % 2 === 1;
          const hinted = hint?.step === 2 && hint.fen === game.fen() && (hint.move.slice(2, 4) === square || hint.move.slice(0, 2) === square);
          return <Button key={square} variant="bare" size="bare" type="button" className={["chess-square", dark ? "square-dark" : "square-light", selected === square && "selected", (last?.from === square || last?.to === square) && "last", move && (piece ? "capture" : "target"), hinted && "hinted", piece?.type === "k" && piece.color === game.turn() && game.isCheck() && "in-check"].filter(Boolean).join(" ")}
            aria-label={`${square}${piece ? `, ${piece.color === "w" ? "белый" : "чёрный"} ${pieceNames[piece.type]}` : ""}`} onClick={() => tap(square)}>
            {piece && <ChessPiece type={piece.type} color={piece.color}/>}
            {file === cols[0] && <span className="rank-label">{rank}</span>}{rank === ranks.at(-1) && <span className="file-label">{file}</span>}
          </Button>;
        }))}
      </div></div>
      {error && <div role="alert"><p className="onboarding-error chat-error">{error}</p><Button variant="outline" onClick={() => { setError(""); setRetry((r) => r + 1); }}>Попробовать снова</Button></div>}
      {!outcome ? <div className="chess-tools">
        <Button variant="soft" onClick={askHint} disabled={!myTurn || thinking}><Lightbulb size={18}/>{hint?.step === 1 && hint.fen === game.fen() ? "Показать" : "Подсказка"}</Button>
        <Button variant="soft" onClick={undo} disabled={thinking || !session.moves.length}><RotateCcw size={18}/>Отменить</Button>
        <Button variant="danger" onClick={() => setAskResign(true)} disabled={thinking}><Flag size={18}/>Сдаться</Button>
      </div> : <div className={`chess-finish ${outcome}`}>
        <div className="chess-finish-title">{outcome === "wins" ? <Trophy/> : <Sparkles/>}<h2>{outcomeCopy[outcome]}</h2></div>
        {freshSticker && <div className="reward-sticker"><img src={level.art} alt={level.sticker}/><span><b>Новая наклейка!</b><br/>{level.sticker} в блокноте</span></div>}
        <p>Огонёк поддержан · +0 XP<br/>{level.name}: {stats[session.level].wins}/{CHESS_STICKER_WINS} побед.</p>
        <div className="chess-review"><h3>Разбор</h3>{review.length ? review.map((r) => <p key={`${r.san}-${r.better}`}><b>{r.san}</b> — {r.label} Лучше: <b>{r.better}</b>.</p>) : <p>Старайся развивать фигуры, защищать короля и проверять угрозы перед каждым ходом.</p>}</div>
        <Button variant="primary" size="lg" className="w-full" onClick={onNew}>Новая партия</Button>
      </div>}
    </main>
    {promotion && <div className="sheet-scrim" onClick={() => setPromotion(null)}><div className="sheet chess-promotion" onClick={(e) => e.stopPropagation()}><h2>Во что превратить?</h2><div>{(["q", "r", "b", "n"] as const).map((p) => <Button key={p} variant="outline" aria-label={pieceNames[p]} onClick={() => void play({ ...promotion, promotion: p })}><ChessPiece type={p} color={session.color}/></Button>)}</div></div></div>}
    {askResign && <div className="sheet-scrim" onClick={() => setAskResign(false)}><div className="sheet" onClick={(e) => e.stopPropagation()}><i className="grabber"/><h2>Сдаться?</h2><p>Партия будет записана как поражение.</p><Button variant="danger" size="lg" onClick={() => { setAskResign(false); onChange({ ...session, resigned: true }); }}>Сдаться</Button><Button variant="ghost" size="lg" onClick={() => setAskResign(false)}>Играть дальше</Button></div></div>}
  </section>;
}