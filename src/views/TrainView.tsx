import { useEffect, useRef, useState } from 'react';
import type { Arrow } from 'react-chessboard';
import { Board } from '../components/Board';
import { EvalBar } from '../components/EvalBar';
import { MoveList } from '../components/MoveList';
import { describeMove, fenOf, playSan, sanSquares, tryMove, turnColor, uciToSan, type Color, type Ply } from '../lib/chess';
import { engine, formatEval } from '../lib/engine';
import { fetchExplorer, games, type ExplorerResult } from '../lib/explorer';
import { useAnalysis, useExplorer } from '../lib/hooks';
import type { Opening } from '../lib/openings';
import { getSettings, useSettings } from '../lib/settings';

/** Where training is guided: the opening line the player follows from the initial position (if any). */
export interface TrainStart {
  line: Ply[];
  opening: Opening | null;
}

const NO_START: TrainStart = { line: [], opening: null };

type Phase = 'user' | 'opponent' | 'checking' | 'done';
type FbKind = 'info' | 'good' | 'bad' | 'trap' | 'done' | 'error';
interface Feedback {
  id: number;
  kind: FbKind;
  text: string;
}

const GREEN = 'rgba(40, 170, 80, 0.85)';
const BLUE = 'rgba(60, 120, 230, 0.75)';
const GAMBIT_RE = /gambit|trap/i;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function arrowFromUci(uci: string, color: string): Arrow {
  return { startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color };
}

function arrowForSan(fen: string, san: string, color: string): Arrow[] {
  const sq = sanSquares(fen, san);
  return sq ? [{ startSquare: sq[0], endSquare: sq[1], color }] : [];
}

/** Next move of the guide line, if the game so far still follows it. */
export function bookMoveAt(line: Ply[], plies: Ply[]): Ply | null {
  if (plies.length >= line.length) return null;
  for (let i = 0; i < plies.length; i++) if (plies[i].san !== line[i].san) return null;
  return line[plies.length];
}

const pctOf = (res: ExplorerResult | null, san: string) => {
  const total = res ? games(res) : 0;
  const m = res?.moves.find((x) => x.san === san);
  return total && m ? Math.round((games(m) / total) * 100) : 0;
};

let fbId = 0;

export function TrainView({ color, pickStart }: { color: Color; pickStart: () => TrainStart }) {
  const settings = useSettings();
  const [base, setBase] = useState<TrainStart>(NO_START);
  const baseRef = useRef(base);
  const [plies, setPlies] = useState<Ply[]>([]);
  const [phase, setPhase] = useState<Phase>('opponent');
  const [log, setLog] = useState<Feedback[]>([]);
  const [extra, setExtra] = useState<Arrow[]>([]);
  const [wrong, setWrong] = useState(0); // failed attempts in the current position
  const [score, setScore] = useState({ ok: 0, bad: 0 });
  const [trap, setTrap] = useState<{ fen: string } | null>(null);
  const [showEval, setShowEval] = useState(false);
  const run = useRef(0);

  const fen = fenOf(plies);
  const sign = color === 'white' ? 1 : -1;
  const userTurn = phase === 'user';
  const book = bookMoveAt(base.line, plies);
  const live = settings.liveHints && userTurn;

  // Live help: best move now, and how opponents most often answer the suggested move.
  const analysis = useAnalysis(fen, settings.engineDepth, showEval || (live && !book));
  const bestSan = analysis?.bestMove ? uciToSan(fen, analysis.bestMove) : null;
  const targetSan = book ? book.san : bestSan;
  const targetFen = userTurn && targetSan ? (playSan(fen, targetSan)?.fen ?? null) : null;
  const reply = useExplorer(live || book ? targetFen : null, settings);
  const here = useExplorer(live && !book ? fen : null, settings);
  const topReply = reply.result?.moves[0] ?? null;

  const say = (kind: FbKind, text: string) => setLog((l) => [{ id: ++fbId, kind, text }, ...l].slice(0, 8));

  function start(b: TrainStart) {
    const id = ++run.current;
    baseRef.current = b;
    setBase(b);
    setPlies([]);
    setLog([]);
    setExtra([]);
    setTrap(null);
    setWrong(0);
    next([], id);
  }

  useEffect(() => {
    start(pickStart());
    return () => {
      run.current++;
    };
  }, [color, pickStart]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Decide who moves next in position `cur`. */
  function next(cur: Ply[], id: number) {
    const line = baseRef.current.line;
    if (line.length && cur.length === line.length) {
      say('done', `📖 Koniec linii otwarcia${baseRef.current.opening ? ` (${baseRef.current.opening.name})` : ''}. Teraz grasz sam – przeciwnik odpowiada najpopularniejszymi ruchami.`);
    }
    if (turnColor(fenOf(cur)) !== color) void opponentMove(cur, id);
    else setPhase('user');
  }

  function finish(text: string) {
    setPhase('done');
    say('done', text);
  }

  /** Opponent follows the opening line, then plays moves chosen by popularity (gambits a bit more often). */
  async function opponentMove(cur: Ply[], id: number) {
    setPhase('opponent');
    const s = getSettings();
    const f = fenOf(cur);
    const line = baseRef.current.line;

    const fromBook = bookMoveAt(line, cur);
    if (fromBook) {
      await sleep(cur.length ? 450 : 200);
      if (id !== run.current) return;
      const nextPlies = [...cur, fromBook];
      setPlies(nextPlies);
      setExtra([]);
      say('info', `Przeciwnik: ${fromBook.san}`);
      next(nextPlies, id);
      return;
    }

    if (cur.length >= Math.max(s.maxPly, line.length + 4)) return finish('🏁 Koniec linii – osiągnięto ustawioną długość. Kliknij „Nowa partia”.');
    let res;
    try {
      res = await fetchExplorer(f, s);
    } catch (e) {
      if (id !== run.current) return;
      setPhase('done');
      say('error', (e as Error).message);
      return;
    }
    if (id !== run.current) return;
    const total = games(res);
    const cands = res.moves.filter((m) => total > 0 && games(m) / total >= s.minShare);
    if (!cands.length) return finish('🏁 Koniec teorii – przeciwnicy rzadko dochodzą do tej pozycji. Kliknij „Nowa partia”.');

    const weights = cands.map((m) => games(m) * (GAMBIT_RE.test(m.opening?.name ?? '') ? 2.5 : 1));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    let pick = cands[0];
    for (let i = 0; i < cands.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        pick = cands[i];
        break;
      }
    }

    await sleep(450);
    if (id !== run.current) return;
    const ply = playSan(f, pick.san);
    if (!ply) return finish('Nie udało się zagrać ruchu przeciwnika.');
    const nextPlies = [...cur, ply];
    const pct = Math.round((games(pick) / total) * 100);
    setPlies(nextPlies);
    setWrong(0);
    setExtra([]);
    setTrap(null);
    const name = pick.opening?.name;
    say('info', `Przeciwnik: ${ply.san} – tak gra ${pct}% graczy${name ? ` · ${name}` : ''}${GAMBIT_RE.test(name ?? '') ? ' 🎲' : ''}`);
    next(nextPlies, id);
    void checkTrap(f, ply, pct, id);
  }

  /** Did the opponent just play a popular mistake (fall into a trap / bad gambit line)? */
  async function checkTrap(before: string, ply: Ply, pct: number, id: number) {
    const d = getSettings().engineDepth;
    const [b, a] = await Promise.all([engine.analyze(before, d), engine.analyze(ply.fen, d)]);
    if (id !== run.current) return;
    const swing = (a.score - b.score) * sign;
    if (swing >= 150 && a.score * sign >= 120) {
      setTrap({ fen: ply.fen });
      say('trap', `⚠️ ${ply.san} to błąd, który gra ${pct}% graczy! Ocena: ${formatEval(a)}. Znajdź ruch, który to karze.`);
    }
  }

  function advance(ply: Ply) {
    const cur = [...plies, ply];
    setPlies(cur);
    setWrong(0);
    setExtra([]);
    setTrap(null);
    next(cur, run.current);
  }

  function onMove(from: string, to: string): boolean {
    if (phase !== 'user') return false;
    const ply = tryMove(fen, from, to);
    if (!ply) return false;

    // Inside the opening line: the line's move is the one to learn.
    if (book) {
      if (ply.san === book.san) {
        if (wrong === 0) setScore((s) => ({ ...s, ok: s.ok + 1 }));
        say('good', `✓ ${ply.san}`);
        advance(ply);
        return true;
      }
      if (wrong === 0) setScore((s) => ({ ...s, bad: s.bad + 1 }));
      setWrong((w) => w + 1);
      say('bad', `✗ ${ply.san}. W ${base.opening ? `otwarciu ${base.opening.name}` : 'tej linii'} grasz teraz ${book.san} (${describeMove(book)}).`);
      return false;
    }

    // Free play: Stockfish and the database judge the move.
    const cur = [...plies, ply];
    setPlies(cur);
    setPhase('checking');
    setExtra([]);
    void judge(fen, ply, cur, run.current);
    return true;
  }

  async function judge(before: string, ply: Ply, cur: Ply[], id: number) {
    const s = getSettings();
    const [b, a, exp] = await Promise.all([
      engine.analyze(before, s.engineDepth),
      engine.analyze(ply.fen, s.engineDepth),
      fetchExplorer(before, s).catch(() => null),
    ]);
    if (id !== run.current) return;
    const loss = (b.score - a.score) * sign;
    const best = b.bestMove ? uciToSan(before, b.bestMove) : null;
    const share = pctOf(exp, ply.san);
    const punishing = trap?.fen === before;
    const isBest = !best || best === ply.san;
    // Near-best moves pass; so do popular moves (e.g. your own gambit) that are only slightly worse.
    const ok = isBest || (punishing ? loss < 60 : loss < 75 || (share >= 10 && loss < 150));

    if (!ok) {
      setPlies(cur.slice(0, -1));
      setPhase('user');
      if (wrong === 0) setScore((sc) => ({ ...sc, bad: sc.bad + 1 }));
      setWrong((w) => w + 1);
      if (b.bestMove) setExtra([arrowFromUci(b.bestMove, BLUE)]);
      say(
        'bad',
        punishing
          ? `✗ ${ply.san} nie wykorzystuje błędu przeciwnika (${formatEval(a)}). Najlepiej: ${best}.`
          : `✗ ${ply.san} traci ok. ${(loss / 100).toFixed(1)} pionka (${formatEval(a)}). Lepiej: ${best}.`,
      );
      return;
    }

    if (wrong === 0) setScore((sc) => ({ ...sc, ok: sc.ok + 1 }));
    say(
      punishing ? 'trap' : 'good',
      `${punishing ? '🎯 Ukarane! ' : '✓ '}${ply.san}${share ? ` (${share}% graczy)` : ''}, ocena ${formatEval(a)}.${
        !isBest ? ` Najlepszy był ${best}.` : ''
      }`,
    );
    setWrong(0);
    setTrap(null);
    next(cur, id);
  }

  async function hint() {
    if (phase !== 'user') return;
    setWrong((w) => Math.max(w, 1));
    if (book) {
      setExtra(arrowForSan(fen, book.san, GREEN));
      return;
    }
    const s = getSettings();
    const a = await engine.analyze(fen, s.engineDepth);
    if (a.bestMove) setExtra([arrowFromUci(a.bestMove, BLUE)]);
  }

  function undo() {
    run.current++;
    let cur = plies.slice(0, -1);
    while (cur.length && turnColor(fenOf(cur)) !== color) cur = cur.slice(0, -1);
    setPlies(cur);
    setExtra([]);
    setTrap(null);
    setWrong(0);
    next(cur, run.current);
  }

  // Guide arrows: the opening move while in the line, otherwise the engine's best move (live help).
  const arrows: Arrow[] = [...extra];
  if (userTurn && book && !arrows.length) arrows.push(...arrowForSan(fen, book.san, GREEN));
  else if (live && analysis?.bestMove && !arrows.length) arrows.push(arrowFromUci(analysis.bestMove, BLUE));

  const status =
    phase === 'user'
      ? trap?.fen === fen
        ? 'Twój ruch – ukarz błąd!'
        : 'Twój ruch'
      : phase === 'opponent'
        ? 'Przeciwnik myśli…'
        : phase === 'checking'
          ? 'Stockfish sprawdza Twój ruch…'
          : 'Koniec partii';

  const popularHere = here.result
    ? here.result.moves.slice(0, 3).map((m) => `${m.san} ${pctOf(here.result, m.san)}%`).join(' · ')
    : null;

  return (
    <div className="layout">
      <div className="board-col">
        {showEval ? <EvalBar analysis={analysis} orientation={color} /> : null}
        <Board fen={fen} orientation={color} canMove={userTurn} arrows={arrows} lastMove={plies.at(-1)?.uci} onMove={onMove} />
        <div className="row">
          <button className="primary" onClick={() => start(pickStart())}>
            Nowa partia
          </button>
          <button onClick={hint} disabled={!userTurn}>
            Podpowiedź
          </button>
          <button onClick={undo} disabled={!plies.length}>
            Cofnij
          </button>
          <label className="toggle">
            <input type="checkbox" checked={showEval} onChange={(e) => setShowEval(e.target.checked)} /> Ocena
          </label>
        </div>
        <MoveList plies={plies} />
      </div>

      <div className="side-col">
        <div className="card">
          {base.opening ? (
            <div className="now-playing">
              <span className="eco">{base.opening.eco}</span> {base.opening.name}
            </div>
          ) : null}
          <div className={`status status-${phase}`}>{status}</div>
          <div className="muted small">
            Grasz {color === 'white' ? 'białymi' : 'czarnymi'} · dobrze: {score.ok} · błędy: {score.bad}
          </div>
        </div>

        {userTurn && (book || live) ? (
          <div className="card">
            {book ? (
              <div>
                📖 Ruch z otwarcia: <b>{book.san}</b> <span className="muted">({describeMove(book)})</span>
              </div>
            ) : (
              <div>
                Najlepszy ruch: <b>{bestSan ?? '…'}</b> <span className="muted">({formatEval(analysis)})</span>
              </div>
            )}
            {targetSan ? (
              <div className="small">
                Najczęstsza odpowiedź przeciwnika na {targetSan}:{' '}
                {reply.loading ? (
                  <span className="muted">…</span>
                ) : topReply ? (
                  <>
                    <b>{topReply.san}</b> <span className="muted">({pctOf(reply.result, topReply.san)}%{topReply.opening ? ` · ${topReply.opening.name}` : ''})</span>
                  </>
                ) : (
                  <span className="muted">brak partii w bazie</span>
                )}
              </div>
            ) : null}
            {popularHere ? <div className="small muted">Najczęściej grane tutaj: {popularHere}</div> : null}
          </div>
        ) : null}

        <div className="card log">
          {log.length === 0 ? <div className="muted">Partia zaczyna się od pozycji startowej.</div> : null}
          {log.map((f) => (
            <div key={f.id} className={`fb fb-${f.kind}`}>
              {f.text}
            </div>
          ))}
        </div>
        <div className="card muted small">
          <b>Jak to działa:</b> partia zaczyna się od początku. Jeśli wybrałeś otwarcie, zielona strzałka prowadzi Cię jego ruchami, a
          przeciwnik gra swoje ruchy z tej linii. Potem przeciwnik odpowiada ruchami z bazy partii, losowanymi według popularności (min.{' '}
          {Math.round(settings.minShare * 100)}% partii; gambity częściej). Niebieska strzałka to najlepszy ruch Stockfisha. Gdy przeciwnik
          wpadnie w pułapkę, dostaniesz ostrzeżenie ⚠️ i musisz go ukarać.
        </div>
      </div>
    </div>
  );
}
