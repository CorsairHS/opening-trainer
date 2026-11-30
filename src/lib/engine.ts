// Stockfish (WASM, single-threaded lite build) in a Web Worker, with a serial job queue and cache.

export interface Analysis {
  /** Centipawns from White's point of view; mates are mapped to ±(10000 - n). */
  score: number;
  mate: number | null; // moves to mate, from White's point of view
  bestMove: string | null; // UCI
  depth: number;
}

type Job = { fen: string; depth: number; resolve: (a: Analysis) => void };

class Engine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private onLine: ((line: string) => void) | null = null;
  private jobs: Job[] = [];
  private busy = false;
  private cache = new Map<string, Analysis>();

  private init() {
    this.ready ??= new Promise((resolve) => {
      this.worker = new Worker('/engine/stockfish-19-lite-single.js');
      this.worker.onmessage = (e) => {
        const line = String(e.data);
        if (line === 'readyok' && this.onLine === null) resolve();
        this.onLine?.(line);
      };
      this.worker.postMessage('uci');
      this.worker.postMessage('setoption name Hash value 32');
      this.worker.postMessage('isready');
    });
    return this.ready;
  }

  analyze(fen: string, depth = 14): Promise<Analysis> {
    const key = `${depth}|${fen}`;
    const hit = this.cache.get(key);
    if (hit) return Promise.resolve(hit);
    return new Promise((resolve) => {
      this.jobs.push({
        fen,
        depth,
        resolve: (a) => {
          this.cache.set(key, a);
          resolve(a);
        },
      });
      void this.pump();
    });
  }

  private async pump() {
    if (this.busy) return;
    const job = this.jobs.shift();
    if (!job) return;
    this.busy = true;
    await this.init();
    const sign = job.fen.split(' ')[1] === 'w' ? 1 : -1;
    let cp = 0;
    let mate: number | null = null;
    let depth = 0;
    this.onLine = (line) => {
      if (line.startsWith('info') && line.includes(' score ')) {
        const m = line.match(/score (cp|mate) (-?\d+)/);
        const d = line.match(/ depth (\d+)/);
        if (m) {
          const v = parseInt(m[2], 10);
          if (m[1] === 'cp') {
            cp = v;
            mate = null;
          } else {
            mate = v;
            cp = v > 0 ? 10000 - v : -10000 - v;
          }
        }
        if (d) depth = parseInt(d[1], 10);
      } else if (line.startsWith('bestmove')) {
        const best = line.split(' ')[1];
        this.onLine = null;
        this.busy = false;
        job.resolve({
          score: cp * sign,
          mate: mate === null ? null : mate * sign,
          bestMove: best && best !== '(none)' ? best : null,
          depth,
        });
        void this.pump();
      }
    };
    this.worker!.postMessage(`position fen ${job.fen}`);
    this.worker!.postMessage(`go depth ${job.depth}`);
  }
}

export const engine = new Engine();

export function formatEval(a: Analysis | null | undefined): string {
  if (!a) return '…';
  if (a.mate !== null) return a.mate === 0 ? '#' : `#${a.mate}`;
  const v = a.score / 100;
  return (v > 0 ? '+' : '') + v.toFixed(1);
}
