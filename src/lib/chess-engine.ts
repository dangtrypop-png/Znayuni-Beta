import { ENGINE_LEVELS } from "@/lib/chess-game";
import type { ChessLevelId } from "@/lib/chess-progress";

export type EngineAnswer = { best: string; score: number };
// Browser-only construction: no worker or model is loaded during SSR.
export class ChessEngine {
  private worker: Worker;
  private ready: Promise<void>;
  private queue: Promise<unknown> = Promise.resolve();
  private disposed = false;
  private pending: { resolve: (answer: EngineAnswer) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout>; score: number; side: number } | null = null;
  private eloMin = 1320;
  private eloMax = 3190;
  private limitSupported = false;
  constructor() {
    this.worker = new Worker("/engines/stockfish-19-lite-single.js");
    this.ready = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Движок не загрузился. Попробуй ещё раз.")), 20000);
      this.worker.onerror = () => { clearTimeout(timer); reject(new Error("Не удалось загрузить соперника.")); this.pending?.reject(new Error("Соперник недоступен.")); };
      this.worker.onmessage = (event: MessageEvent<string>) => {
        const line = String(event.data);
        if (line.includes("option name UCI_LimitStrength")) this.limitSupported = true;
        const range = line.match(/option name UCI_Elo.*min (\d+) max (\d+)/);
        if (range) { this.eloMin = Number(range[1]); this.eloMax = Number(range[2]); }
        if (line === "uciok") { this.worker.postMessage("setoption name Hash value 16"); this.worker.postMessage("isready"); }
        if (line === "readyok") { clearTimeout(timer); resolve(); }
        const score = line.match(/score (cp|mate) (-?\d+)/);
        if (score && this.pending) this.pending.score = (score[1] === "mate" ? Math.sign(Number(score[2])) * 100000 : Number(score[2])) * this.pending.side;
        if (line.startsWith("bestmove ") && this.pending) {
          const pending = this.pending; this.pending = null; clearTimeout(pending.timer);
          pending.resolve({ best: line.split(" ")[1] ?? "", score: pending.score });
        }
      };
      this.worker.postMessage("uci");
    });
    // The first request still receives the rejection; avoid an unhandled promise during loading.
    void this.ready.catch(() => undefined);
  }
  search(fen: string, level?: ChessLevelId): Promise<EngineAnswer> {
    const job = this.queue.then(async () => {
      await this.ready;
      if (this.disposed) throw new Error("Партия закрыта.");
      const config = level ? ENGINE_LEVELS[level] : null;
      this.worker.postMessage(`setoption name Skill Level value ${config?.skill ?? 20}`);
      if (this.limitSupported) {
        this.worker.postMessage(`setoption name UCI_LimitStrength value ${Boolean(config && config.elo >= this.eloMin)}`);
        if (config) this.worker.postMessage(`setoption name UCI_Elo value ${Math.max(this.eloMin, Math.min(this.eloMax, config.elo))}`);
      }
      this.worker.postMessage(`position fen ${fen}`);
      return new Promise<EngineAnswer>((resolve, reject) => {
        const timer = setTimeout(() => { this.worker.postMessage("stop"); this.pending = null; reject(new Error("Соперник задумался слишком долго. Попробуй ещё раз.")); }, 15000);
        this.pending = { resolve, reject, timer, score: 0, side: fen.split(" ")[1] === "w" ? 1 : -1 };
        this.worker.postMessage(config ? `go depth ${config.depth} movetime ${config.time}` : "go depth 12 movetime 450");
      });
    });
    this.queue = job.catch(() => undefined);
    return job;
  }
  dispose() {
    this.disposed = true;
    if (this.pending) { clearTimeout(this.pending.timer); this.pending.reject(new Error("Партия закрыта.")); this.pending = null; }
    this.worker.terminate();
  }
}