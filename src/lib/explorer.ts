// Lichess opening explorer client with a serial request queue, rate-limit backoff and persistent cache.
import { getToken } from './auth';
import { idbGet, idbSet } from './idb';
import { posKey } from './chess';
import type { Settings } from './settings';

export interface Opening {
  eco: string;
  name: string;
}

export interface ExplorerMove {
  uci: string;
  san: string;
  white: number;
  draws: number;
  black: number;
  averageRating?: number;
  opening?: Opening | null;
}

export interface ExplorerResult {
  white: number;
  draws: number;
  black: number;
  moves: ExplorerMove[];
  opening: Opening | null;
}

export class AuthRequiredError extends Error {
  constructor() {
    super('Baza partii Lichess wymaga zalogowania przez Lichess (zakładka Ustawienia). Możesz też przełączyć źródło na „Mistrzowie”.');
  }
}

export const games = (m: { white: number; draws: number; black: number }) => m.white + m.draws + m.black;

const memCache = new Map<string, ExplorerResult>();
const inflight = new Map<string, Promise<ExplorerResult>>();
let queue: Promise<unknown> = Promise.resolve();
let lastRequest = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function buildUrl(fen: string, s: Settings) {
  const p = new URLSearchParams({ fen, moves: '15', topGames: '0' });
  if (s.source === 'lichess') {
    p.set('variant', 'standard');
    p.set('recentGames', '0');
    p.set('ratings', s.ratings.join(','));
    p.set('speeds', s.speeds.join(','));
    return `https://explorer.lichess.ovh/lichess?${p}`;
  }
  return `https://explorer.lichess.ovh/masters?${p}`;
}

async function request(url: string, attempt = 0): Promise<ExplorerResult> {
  const wait = lastRequest + 250 - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();
  const token = getToken();
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (res.status === 401) throw new AuthRequiredError();
  if (res.status === 429 && attempt < 2) {
    await sleep(60_000);
    return request(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`Explorer: HTTP ${res.status}`);
  return res.json();
}

export function fetchExplorer(fen: string, s: Settings): Promise<ExplorerResult> {
  const url = buildUrl(fen, s);
  const key = buildUrl(posKey(fen), s);
  const hit = memCache.get(key);
  if (hit) return Promise.resolve(hit);
  const running = inflight.get(key);
  if (running) return running;

  const p = (async () => {
    const stored = await idbGet<{ t: number; r: ExplorerResult }>(key);
    if (stored && Date.now() - stored.t < 30 * 86_400_000) return stored.r;
    // Serialize network calls: Lichess asks clients to make one request at a time.
    const job = queue.then(() => request(url));
    queue = job.catch(() => undefined);
    const r = await job;
    void idbSet(key, { t: Date.now(), r });
    return r;
  })();
  inflight.set(key, p);
  p.then((r) => memCache.set(key, r))
    .catch(() => undefined)
    .finally(() => inflight.delete(key));
  return p;
}
