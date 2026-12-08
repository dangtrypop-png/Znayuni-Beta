import { useEffect, useMemo, useRef, useState } from "react";
import type { Move, PieceSymbol, Square } from "chess.js";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Flag, Lightbulb, RotateCcw, Sparkles, Trophy, Check, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChessReviewSummary } from "@/components/chess-study";
import { MessageResponse } from "@/components/ai-elements/message";
import { ChessPiece } from "@/components/chess-piece";
import { characterImages, type Mood, type Teacher } from "@/lib/characters";
import { CHESS_LEVELS, CHESS_STICKER_WINS, type ChessProgress } from "@/lib/chess-progress";
import { ENGINE_LEVELS, gameOutcome, moveQuality, pieceNames, restoreGame, uciMove, type ChessOutcome, type ChessSession } from "@/lib/chess-game";
import { boardPieces, BOT_PAUSE_MS, BOT_PREVIEW_MS, PIECE_SLIDE_MS, gradeLabels, gradeSymbols, keyMoments, moveDescription, positionComment, reviewedMove, scoreLabel, type ChessMoment, type ReviewedMove } from "@/lib/chess-review";
import type { ChessEngine } from "@/lib/chess-engine";

const files = "abcdefgh";
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const outcomeCopy = { wins: "Победа!", losses: "Партия окончена", draws: "Ничья" };
export function ChessGame({ teacher, session, stats, onChange, onFinish, onExit, onNew }: {
  teacher: Teacher; session: ChessSession; stats: ChessProgress;
  onChange: (session: ChessSession) => void; onFinish: (outcome: ChessOutcome) => void; onExit: () => void; onNew: () => void;
}) {
  const game = useMemo(() => restoreGame(session.moves), [session.moves]);
  const engine = useRef<ChessEngine | null>(null);
  const currentSession = useRef(session); currentSession.current = session;
  const [ready, setReady] = useState(false);
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [mood, setMood] = useState<Mood>("wait");
  const [bubble, setBubble] = useState("Твой ход. Я рядом!");
  const [thinking, setThinking] = useState(false);
  const [sliding, setSliding] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [hint, setHint] = useState<{ fen: string; move: string; step: 1 | 2 } | null>(null);
  const [error, setError] = useState("");
  const [askResign, setAskResign] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const [practice, setPractice] = useState<{ moment: ChessMoment; moves: string[]; fixed: boolean } | null>(null);
  const [practiceMessage, setPracticeMessage] = useState("");
  const [review, setReview] = useState<ChessMoment[]>(session.review ?? []);
  const [analysis, setAnalysis] = useState({ running: false, done: 0, total: 0 });
  const [reviewError, setReviewError] = useState("");
  const [reviewRetry, setReviewRetry] = useState(0);
  const [allReview, setAllReview] = useState<ReviewedMove[]>(session.moveReview ?? []);
  const [studying, setStudying] = useState(false);
  const [showBest, setShowBest] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>(session.coachNotes ?? {});
  const [aiPly, setAiPly] = useState<number | null>(null);
  const [aiError, setAiError] = useState("");
  const aiBusy = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const board = useRef<HTMLDivElement>(null);
  const level = CHESS_LEVELS.find((l) => l.id === session.level) ?? CHESS_LEVELS[0];
  const outcome = gameOutcome(game, session.color, session.resigned);
  const history = game.history({ verbose: true });
  const positionIndex = cursor ?? history.length;
  const reviewMove = allReview.find((m) => m.ply === positionIndex);
  const baseMoves = practice ? practice.moves : cursor === null ? session.moves : session.moves.slice(0, cursor);
  const visibleMoves = useMemo(() => {
    if (!showBest || !reviewMove || practice) return baseMoves;
    const alternative = restoreGame(session.moves.slice(0, reviewMove.ply - 1));
    alternative.move({ from: reviewMove.best.slice(0, 2), to: reviewMove.best.slice(2, 4), promotion: reviewMove.best[4] ?? "q" });
    return alternative.history();
  }, [showBest, reviewMove, practice, baseMoves, session.moves]);
  const visibleGame = useMemo(() => restoreGame(visibleMoves), [visibleMoves]);
  const pieces = useMemo(() => boardPieces(visibleMoves), [visibleMoves]);
  const last = visibleGame.history({ verbose: true }).at(-1);
  const legal = selected ? visibleGame.moves({ square: selected, verbose: true }) : [];
  const myTurn = game.turn() === session.color && !outcome;
  const browsing = cursor !== null;
  const canPlay = practice ? !practice.fixed && !sliding : myTurn && !thinking && !sliding && !browsing && !studying;
  const ranks = session.color === "w" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const cols = session.color === "w" ? [...files] : [...files].reverse();
  const say = (text: string, next: Mood) => { setBubble(text); setMood(next); };

  useEffect(() => {
    let live = true;
    void import("@/lib/chess-engine").then(({ ChessEngine }) => { if (live) { engine.current = new ChessEngine(); setReady(true); } });
    return () => { live = false; engine.current?.dispose(); engine.current = null; };
  }, []);
  useEffect(() => {
    if (!outcome) return;
    if (!session.recorded) { onFinish(outcome); onChange({ ...session, recorded: true }); }
    say(outcome === "wins" ? "Чистая победа! Вспомним важные моменты." : outcome === "draws" ? "Достойная ничья. Посмотрим, чему научились." : "Разберём партию и станем сильнее.", outcome === "wins" ? "sing" : "happy");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome]);

  useEffect(() => {
    if (!ready || outcome || game.turn() === session.color) return;
    let cancelled = false;
    const run = async () => {
      if (!engine.current) return;
      setThinking(true); setError("");
      try {
        const start = Date.now();
        const answer = await engine.current.search(game.fen(), session.level);
        await wait(Math.max(0, BOT_PAUSE_MS - (Date.now() - start)));
        if (cancelled) return;
        const config = ENGINE_LEVELS[session.level]; const moves = game.moves({ verbose: true });
        const randomMove = Math.random() < config.random ? moves[Math.floor(Math.random() * moves.length)] : undefined;
        const chosen = randomMove ? uciMove(randomMove) : answer.best;
        setPreview(chosen.slice(0, 2));
        await wait(BOT_PREVIEW_MS);
        if (cancelled) return;
        const after = restoreGame(session.moves);
        const made = after.move({ from: chosen.slice(0, 2), to: chosen.slice(2, 4), promotion: chosen[4] ?? "q" });
        setSliding(true); setPreview(null);
        onChange({ ...currentSession.current, moves: [...session.moves, made.san] });
        say(`Соперник сыграл ${made.san}. ${positionComment(session.moves, made)}`, after.isCheck() ? "listen" : made.captured ? "sad" : "wait");
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Соперник не ответил."); }
      finally { if (!cancelled) { setThinking(false); setPreview(null); } }
    };
    void run();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.moves.length, outcome, ready, retry]);
  useEffect(() => {
    setThinking(false); setSliding(true);
    const timer = setTimeout(() => setSliding(false), PIECE_SLIDE_MS);
    return () => clearTimeout(timer);
  }, [session.moves.length, practice?.moves.length]);

  // Analyse the complete saved game, not an ephemeral list of live mistakes.
  useEffect(() => {
    if (!outcome || !ready || session.moveReview?.length === session.moves.length) return;
    let cancelled = false;
    const run = async () => {
      const coach = engine.current; if (!coach) return;
      setAnalysis({ running: true, done: 0, total: history.length }); setReviewError("");
      const moments: ReviewedMove[] = [];
      try {
        if (!history.length) { onChange({ ...currentSession.current, moveReview: [], review: [] }); return; }
        let best = await coach.search(restoreGame([]).fen());
        for (const [index, move] of history.entries()) {
          if (cancelled) return;
          const before = session.moves.slice(0, index); const afterGame = restoreGame(session.moves.slice(0, index + 1));
          const next = afterGame.isCheckmate() ? { best: "", score: move.color === "w" ? 100000 : -100000 } : afterGame.isDraw() ? { best: "", score: 0 } : await coach.search(afterGame.fen());
          if (cancelled) return;
          moments.push(reviewedMove(before, move, best.best, best.score, next.score));
          best = next;
          setAnalysis({ running: true, done: moments.length, total: history.length });
          setAllReview([...moments]);
          setReview(keyMoments(moments.filter((m) => m.color === session.color)));
        }
        const final = keyMoments(moments.filter((m) => m.color === session.color)); setReview(final);
        onChange({ ...currentSession.current, review: final, moveReview: moments });
      } catch { if (!cancelled) setReviewError("Не удалось закончить разбор. Попробуем ещё раз?"); }
      finally { if (!cancelled) setAnalysis((a) => ({ ...a, running: false })); }
    };
    void run(); return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome, ready, reviewRetry]);

  async function play(move: { from: Square; to: Square; promotion?: PieceSymbol }) {
    if (!canPlay) return;
    const next = restoreGame(visibleMoves); let made: Move;
    try { made = next.move(move); } catch { return; }
    setSelected(null); setPromotion(null); setHint(null);
    if (practice) {
      if (uciMove(made) === practice.moment.best) { setPractice({ ...practice, moves: next.history(), fixed: true }); setPracticeMessage("Верно! Сравни эту позицию с ходом в партии."); }
      else setPracticeMessage(`Попробуй иначе. Обрати внимание на ${practice.moment.best.slice(0, 2)}.`);
      return;
    }
    const beforeMoves = session.moves;
    onChange({ ...session, moves: next.history() });
    say(positionComment(session.moves, made), next.isCheck() ? "listen" : "happy");
    if (!engine.current || next.isGameOver()) return;
    try {
      const best = await engine.current.search(game.fen());
      const after = await engine.current.search(next.fen());
      if (currentSession.current.moves.length !== beforeMoves.length + 1) return;
      const quality = moveQuality(Math.max(0, (best.score - after.score) * (session.color === "w" ? 1 : -1)));
      say(`${quality.label} ${positionComment(beforeMoves, made)}`, quality.mood);
    } catch { /* The game is independent of coaching availability. */ }
  }
  function tap(square: Square) {
    if (!canPlay) return;
    const target = legal.find((m) => m.to === square);
    if (selected && target) { if (target.promotion) setPromotion({ from: selected, to: square }); else void play({ from: selected, to: square }); return; }
    const piece = visibleGame.get(square); setSelected(piece?.color === session.color && selected !== square ? square : null);
  }
  async function askHint() {
    if (practice) { setSelected(practice.moment.best.slice(0, 2) as Square); setPracticeMessage(`Попробуй ${practice.moment.better}.`); return; }
    if (!canPlay || !engine.current) return;
    const fen = game.fen();
    if (hint?.fen === fen && hint.step === 1) { setHint({ ...hint, step: 2 }); setSelected(hint.move.slice(0, 2) as Square); say(`Попробуй ${restoreGame(session.moves).move({ from: hint.move.slice(0, 2), to: hint.move.slice(2, 4), promotion: hint.move[4] ?? "q" }).san}.`, "happy"); return; }
    setThinking(true);
    try { const answer = await engine.current.search(fen); const piece = game.get(answer.best.slice(0, 2) as Square); setHint({ fen, move: answer.best, step: 1 }); say(`Обрати внимание: ${piece ? pieceNames[piece.type] : "фигура"} на ${answer.best.slice(0, 2)}.`, "listen"); }
    catch (e) { setError(e instanceof Error ? e.message : "Подсказка не загрузилась."); }
    finally { setThinking(false); }
  }
  function undo() {
    if (outcome || thinking || sliding || browsing || !session.moves.length) return;
    const replay = restoreGame(session.moves); replay.undo(); if (replay.turn() !== session.color) replay.undo();
    onChange({ ...session, moves: replay.history() }); setSelected(null); setHint(null); say("Перепишем этот момент.", "wait");
  }
  function browse(ply: number) { setPractice(null); setSelected(null); setHint(null); setShowBest(false); setAiError(""); setCursor(ply >= history.length ? null : Math.max(0, ply)); }
  function openPractice(moment: ChessMoment) { setShowBest(false); setPractice({ moment, moves: session.moves.slice(0, moment.ply - 1), fixed: false }); setPracticeMessage("Найди более сильный ход."); setCursor(null); setSelected(null); board.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }
  function startStudy() { setStudying(true); browse(1); window.scrollTo({ top: 0, behavior: "smooth" }); }
  async function explainWithAi() {
    if (!reviewMove || aiBusy.current || notes[String(reviewMove.ply)]) return;
    const ply = reviewMove.ply; aiBusy.current = true; setAiPly(ply); setAiError("");
    let text = "";
    try {
      const response = await fetch("/api/chess-coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ moves: session.moves, ply, best: reviewMove.best, loss: reviewMove.loss, teacher }) });
      if (!response.ok) throw new Error(await response.text());
      const reader = response.body?.getReader(); if (!reader) throw new Error("Комментарий не загрузился.");
      const decoder = new TextDecoder(); let buffer = ""; let completed = false;
      while (true) {
        const chunk = await reader.read(); buffer += decoder.decode(chunk.value, { stream: !chunk.done });
        const lines = buffer.split("\n"); buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line) continue;
          const event: { delta?: string; error?: string; done?: boolean } = JSON.parse(line);
          if (event.error) throw new Error(event.error);
          if (event.delta) { text += event.delta; if (alive.current) setNotes((n) => ({ ...n, [String(ply)]: text })); }
          if (event.done) completed = true;
        }
        if (chunk.done) break;
      }
      if (!completed || !text) throw new Error("Объяснение прервалось. Можно попробовать позже.");
      if (alive.current) onChange({ ...currentSession.current, coachNotes: { ...currentSession.current.coachNotes, [String(ply)]: text } });
    } catch (error) { if (alive.current) setAiError(error instanceof Error ? error.message : "ИИ пока недоступен. Объяснение позиции остаётся на экране."); }
    finally { aiBusy.current = false; if (alive.current) setAiPly(null); }
  }
  const freshSticker = outcome === "wins" && stats[session.level].wins === CHESS_STICKER_WINS;
  const coachText = practice ? practiceMessage : studying && reviewMove ? reviewMove.comment : studying && !positionIndex ? "Начальная позиция. Посмотрим, как развивалась партия." : browsing && last ? positionComment(session.moves.slice(0, positionIndex - 1), last) : bubble;
  const coachMood: Mood = practice?.fixed ? "happy" : studying && reviewMove ? reviewMove.grade === "blunder" || reviewMove.grade === "mistake" ? "sad" : reviewMove.grade === "inaccuracy" ? "listen" : "happy" : mood;
  const status = practice ? practiceMessage : studying ? `${showBest ? "Лучший вариант" : "Ход"} ${Math.ceil(positionIndex / 2)} · ${reviewMove?.color === "w" ? "белые" : "чёрные"}` : browsing ? `Позиция после ${positionIndex} полуходов` : thinking ? "Соперник думает…" : sliding ? "Ход на доске…" : outcome ? outcomeCopy[outcome] : myTurn ? "Твой ход" : "Ход соперника";
  return <section className="screen content-screen chess-game">
    <header className="page-header"><Button variant="soft" size="icon" aria-label={studying ? "К итогу партии" : "К выбору соперника"} onClick={() => { if (studying) { setStudying(false); browse(history.length); } else onExit(); }}><ArrowLeft/></Button><h1>{studying ? "Изучаем партию" : level.name}</h1><img className="chess-header-sticker" src={level.art} alt={level.sticker}/></header>
    <main className="chess-play">
      <div className={`chess-coach chess-game-coach ${studying ? "study-coach" : ""}`}><img src={characterImages[teacher][coachMood]} alt={teacher === "yuni" ? "Юни" : "Рэй"}/><div key={coachText} className="card-bubble pop">{studying && reviewMove && <div className="study-move-heading"><i className={`move-grade grade-${reviewMove.grade}`}>{gradeSymbols[reviewMove.grade]}</i><b>{reviewMove.san} · {gradeLabels[reviewMove.grade]}</b><small>{scoreLabel(reviewMove.score)}</small></div>}{coachText}</div></div>
      <div className="chess-board-status" role="status">{status}{thinking && <span className="thinking-dots" aria-hidden="true">•••</span>}</div>
      <div className="chess-board-wrap" ref={board}><div className={`chess-board ${browsing ? "is-browsing" : ""}`} aria-label="Шахматная доска">
        {ranks.flatMap((rank) => cols.map((file) => {
          const square = `${file}${rank}` as Square; const piece = visibleGame.get(square); const move = legal.find((m) => m.to === square);
          const dark = (files.indexOf(file) + rank) % 2 === 1;
          const hinted = hint?.step === 2 && hint.fen === game.fen() && (hint.move.slice(2, 4) === square || hint.move.slice(0, 2) === square);
          return <Button key={square} variant="bare" size="bare" className={["chess-square", dark ? "square-dark" : "square-light", selected === square && "selected", (last?.from === square || last?.to === square) && "last", move && (piece ? "capture" : "target"), hinted && "hinted", preview === square && "bot-preview", piece?.type === "k" && piece.color === visibleGame.turn() && visibleGame.isCheck() && "in-check"].filter(Boolean).join(" ")}
            aria-label={`${square}${piece ? `, ${piece.color === "w" ? "белый" : "чёрный"} ${pieceNames[piece.type]}` : ""}`} onClick={() => tap(square)}>
            {file === cols[0] && <span className="rank-label">{rank}</span>}{rank === ranks.at(-1) && <span className="file-label">{file}</span>}
          </Button>;
        }))}
        <div className="chess-piece-layer" aria-hidden="true">{pieces.map((piece) => <div key={piece.id} className="moving-piece" style={{ ['--col' as string]: cols.indexOf(piece.square[0] ?? "a"), ['--row' as string]: ranks.indexOf(Number(piece.square[1])) }}><ChessPiece type={piece.type} color={piece.color}/></div>)}</div>
      </div></div>
      {practice ? <div className="chess-practice-tools"><Button variant="soft" onClick={askHint} disabled={practice.fixed}><Lightbulb size={18}/>Подсказка</Button><Button variant="outline" onClick={() => { setPractice(null); setSelected(null); }}>К разбору</Button></div> : <>
        <div className="chess-timeline" aria-label="История ходов">{history.map((m, i) => <Button key={i} variant="bare" size="bare" className={`timeline-move ${positionIndex === i + 1 ? "active" : ""}`} aria-pressed={positionIndex === i + 1} onClick={(e) => { browse(i + 1); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }}>{i % 2 === 0 && <small>{Math.floor(i / 2) + 1}.</small>}{m.san}{studying && allReview[i] && <i className={`move-grade grade-${allReview[i].grade}`}>{gradeSymbols[allReview[i].grade]}</i>}</Button>)}</div>
        <div className="chess-history-controls">
          <Button variant="ghost" size="icon" title="К началу партии" aria-label="К началу партии" disabled={!positionIndex} onClick={() => browse(0)}><ChevronsLeft/></Button>
          <Button variant="ghost" size="icon" title="Предыдущий ход" aria-label="Предыдущий ход" disabled={!positionIndex} onClick={() => browse(positionIndex - 1)}><ChevronLeft/></Button>
          <span>{positionIndex}/{history.length}</span>
          <Button variant="ghost" size="icon" title="Следующий ход" aria-label="Следующий ход" disabled={positionIndex >= history.length} onClick={() => browse(positionIndex + 1)}><ChevronRight/></Button>
          <Button variant="ghost" size="icon" title="К текущему ходу" aria-label="К текущему ходу" disabled={cursor === null} onClick={() => browse(history.length)}><ChevronsRight/></Button>
        </div>
        {browsing && !studying && <Button variant="outline" className="chess-return" onClick={() => browse(history.length)}>К текущей позиции</Button>}
      </>}
      {studying && !practice && reviewMove && <section className="study-actions">
        <div className="study-tools"><Button variant="soft" aria-pressed={showBest} onClick={() => setShowBest((value) => !value)}><Lightbulb size={18}/>{showBest ? "Ход в партии" : "Лучший ход"}</Button><Button variant="outline" onClick={() => openPractice(reviewMove)}><RotateCcw size={18}/>Попробовать</Button></div>
        {showBest && <p className="study-alternative">В партии: <b>{reviewMove.san}</b> · Лучше: <b>{reviewMove.better}</b><br/>{reviewMove.explanation}</p>}
        <Button variant="primary" size="lg" className="w-full study-next" onClick={() => { if (positionIndex < history.length) browse(positionIndex + 1); else { setStudying(false); browse(history.length); } }}>{positionIndex < history.length ? "Следующий ход" : "К итогу партии"}<ChevronRight size={20}/></Button>
        <div className="study-ai"><Button variant="ghost" disabled={aiPly !== null || Boolean(notes[String(reviewMove.ply)])} onClick={() => void explainWithAi()}><MessageCircle size={18}/>{aiPly === reviewMove.ply ? "Тренер обдумывает…" : "Объяснить подробнее с ИИ"}</Button>{notes[String(reviewMove.ply)] && <div className="study-ai-note"><MessageResponse>{notes[String(reviewMove.ply)] ?? ""}</MessageResponse></div>}{aiError && <p role="alert">{aiError}</p>}</div>
      </section>}
      {error && <div role="alert"><p className="onboarding-error chat-error">{error}</p><Button variant="outline" onClick={() => { setError(""); setRetry((r) => r + 1); }}>Попробовать снова</Button></div>}
      {!outcome ? <div className="chess-tools">
        <Button variant="soft" onClick={askHint} disabled={!canPlay}><Lightbulb size={18}/>{hint?.step === 1 && hint.fen === game.fen() ? "Показать" : "Подсказка"}</Button>
        <Button variant="soft" onClick={undo} disabled={thinking || sliding || browsing || !session.moves.length}><RotateCcw size={18}/>Отменить</Button>
        <Button variant="danger" onClick={() => setAskResign(true)} disabled={thinking || sliding}><Flag size={18}/>Сдаться</Button>
      </div> : !studying && <div className="chess-finish">
        <div className="chess-finish-title">{outcome === "wins" ? <Trophy/> : <Sparkles/>}<h2>{outcomeCopy[outcome]}</h2></div>
        {freshSticker && <div className="reward-sticker"><img src={level.art} alt={level.sticker}/><span><b>Новая наклейка!</b><br/>{level.sticker} в блокноте</span></div>}
        <p>Огонёк поддержан · {level.name}: {stats[session.level].wins}/{CHESS_STICKER_WINS} побед.</p>
        {!analysis.running && allReview.length === history.length && history.length > 0 && <ChessReviewSummary moves={allReview} color={session.color} onStart={startStudy}/>}
        <div className="chess-review"><h3>Ключевые моменты</h3>{analysis.running && <><p role="status">Изучаю каждый ход… {analysis.done}/{analysis.total}</p><progress className="review-progress" value={analysis.done} max={analysis.total || 1}/></>}
          {!analysis.running && review.map((r, i) => <article className="chess-moment" key={r.ply}><span className="eyebrow">Момент {i + 1} · ход {Math.ceil(r.ply / 2)}</span><h4>{r.san} → {r.better}</h4><p>{r.explanation}</p><Button variant="soft" onClick={() => openPractice(r)}>{practice?.moment.ply === r.ply && practice.fixed ? <Check size={18}/> : <RotateCcw size={18}/>}Попробовать на доске</Button></article>)}
          {!analysis.running && !review.length && !reviewError && <p>Пока нет твоих ходов для разбора. Сыграем ещё?</p>}
          {reviewError && <><p role="alert">{reviewError}</p><Button variant="outline" onClick={() => setReviewRetry((v) => v + 1)}>Повторить разбор</Button></>}
        </div><Button variant="primary" size="lg" className="w-full" onClick={onNew}>Новая партия</Button>
      </div>}
    </main>
    {promotion && <div className="sheet-scrim" onClick={() => setPromotion(null)}><div className="sheet chess-promotion" onClick={(e) => e.stopPropagation()}><h2>Во что превратить?</h2><div>{(["q", "r", "b", "n"] as const).map((p) => <Button key={p} variant="outline" aria-label={pieceNames[p]} onClick={() => void play({ ...promotion, promotion: p })}><ChessPiece type={p} color={session.color}/></Button>)}</div></div></div>}
    {askResign && <div className="sheet-scrim" onClick={() => setAskResign(false)}><div className="sheet" onClick={(e) => e.stopPropagation()}><i className="grabber"/><h2>Сдаться?</h2><p>Партия будет записана как поражение.</p><Button variant="danger" size="lg" onClick={() => { setAskResign(false); onChange({ ...session, resigned: true }); }}>Сдаться</Button><Button variant="ghost" size="lg" onClick={() => setAskResign(false)}>Играть дальше</Button></div></div>}
  </section>;
}
