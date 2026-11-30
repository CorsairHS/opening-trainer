import { useEffect, useRef, useState } from 'react';
import type { Arrow } from 'react-chessboard';
import { Board } from '../components/Board';
import { EvalBar } from '../components/EvalBar';
import { MoveList } from '../components/MoveList';
import { fenOf, playSan, posKey, sanSquares, tryMove, turnColor, uciToSan, type Color, type Ply } from '../lib/chess';
import { engine, formatEval } from '../lib/engine';
import { fetchExplorer, games } from '../lib/explorer';
import { useAnalysis } from '../lib/hooks';
import { addMove, getEntry, isDue, recordResult, repStats, useRepertoire } from '../lib/repertoire';
import type { Opening } from '../lib/openings';
import { getSettings, useSettings } from '../lib/settings';

/** Where a training line begins: the start line and the opening it belongs to (if any). */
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
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function arrowFromUci(uci: string, color: string): Arrow {
  return { startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color };
}

function arrowsForSans(fen: string, sans: string[], color: string): Arrow[] {
  return sans.flatMap((san) => {
    const sq = sanSquares(fen, san);
    return sq ? [{ startSquare: sq[0], endSquare: sq[1], color }] : [];
  });
}

let fbId = 0;

export function TrainView({ color, pickStart }: { color: Color; pickStart: () => TrainStart }) {
  const settings = useSettings();
  useRepertoire(); // re-render on repertoire changes (stats)
  const [base, setBase] = useState<TrainStart>(NO_START);
  const baseRef = useRef(base);
  const [plies, setPlies] = useState<Ply[]>([]);
  const [phase, setPhase] = useState<Phase>('opponent');
  const [log, setLog] = useState<Feedback[]>([]);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [wrong, setWrong] = useState(0); // failed attempts in the current position
  const [score, setScore] = useState({ ok: 0, bad: 0 });
  const [trap, setTrap] = useState<{ fen: string; best: string | null } | null>(null);
  const [pendingSave, setPendingSave] = useState<{ key: string; san: string } | null>(null);
  const [showEval, setShowEval] = useState(false);
  const run = useRef(0);

  const fen = fenOf(plies);
  const sign = color === 'white' ? 1 : -1;
  const analysis = useAnalysis(fen, settings.engineDepth, showEval);
  const stats = repStats(color);

  const say = (kind: FbKind, text: string) => setLog((l) => [{ id: ++fbId, kind, text }, ...l].slice(0, 8));

  function start(b: TrainStart) {
    const id = ++run.current;
    baseRef.current = b;
    setBase(b);
    setPlies(b.line);
    setLog([]);
    setArrows([]);
    setTrap(null);
    setWrong(0);
    setPendingSave(null);
    next(b.line, id);
  }

  useEffect(() => {
    start(pickStart());
    return () => {
      run.current++;
    };
  }, [color, pickStart]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Decide who moves next in position `cur`. */
  function next(cur: Ply[], id: number) {
    const f = fenOf(cur);
    if (turnColor(f) !== color) {
      void opponentMove(cur, id);
      return;
    }
    setPhase('user');
    const entry = getEntry(color, posKey(f));
    if (getSettings().showHints && entry) setArrows(arrowsForSans(f, entry.moves, GREEN));
  }

  function finish(text: string) {
    setPhase('done');
    say('done', text);
  }

  /** Opponent plays a move chosen by popularity in the explorer database. */
  async function opponentMove(cur: Ply[], id: number) {
    setPhase('opponent');
    const s = getSettings();
    const f = fenOf(cur);
    if (cur.length >= s.maxPly) return finish('🏁 Koniec linii – osiągnięto ustawioną głębokość. Kliknij „Nowa linia”.');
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
    if (!cands.length) return finish('🏁 Koniec teorii – przeciwnicy rzadko dochodzą do tej pozycji. Kliknij „Nowa linia”.');

    // Weight by popularity; positions you still need to review come up more often.
    const weights = cands.map((m) => {
      const after = playSan(f, m.san);
      return games(m) * (after && isDue(getEntry(color, posKey(after.fen))) ? 3 : 1);
    });
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    let pick = cands[0];
    for (let i = 0; i < cands.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        pick = cands[i];
        break;
      }
    }

    await sleep(cur.length ? 450 : 150);
    if (id !== run.current) return;
    const ply = playSan(f, pick.san);
    if (!ply) return finish('Nie udało się zagrać ruchu przeciwnika.');
    const nextPlies = [...cur, ply];
    const pct = Math.round((games(pick) / total) * 100);
    setPlies(nextPlies);
    setWrong(0);
    setArrows([]);
    setTrap(null);
    say('info', `Przeciwnik: ${ply.san} – tak gra ${pct}% graczy${pick.opening ? ` · ${pick.opening.name}` : ''}`);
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
      setTrap({ fen: ply.fen, best: a.bestMove });
      say('trap', `⚠️ ${ply.san} to błąd, który gra ${pct}% graczy! Ocena: ${formatEval(a)}. Znajdź ruch, który to karze.`);
    }
  }

  function onMove(from: string, to: string): boolean {
    if (phase !== 'user') return false;
    const ply = tryMove(fen, from, to);
    if (!ply) return false;
    const key = posKey(fen);
    const entry = getEntry(color, key);
    setPendingSave(null);

    if (entry?.moves.length) {
      if (entry.moves.includes(ply.san)) {
        if (wrong === 0) {
          recordResult(color, key, true);
          setScore((s) => ({ ...s, ok: s.ok + 1 }));
        }
        say('good', `✓ ${ply.san}${entry.moves.length > 1 ? ' (jeden z Twoich ruchów)' : ''}`);
        const cur = [...plies, ply];
        setPlies(cur);
        setWrong(0);
        setArrows([]);
        setTrap(null);
        next(cur, run.current);
        return true;
      }
      if (wrong === 0) {
        recordResult(color, key, false);
        setScore((s) => ({ ...s, bad: s.bad + 1 }));
      }
      const n = wrong + 1;
      setWrong(n);
      if (n >= 2) {
        setArrows(arrowsForSans(fen, entry.moves, GREEN));
        say('bad', `✗ ${ply.san}. W repertuarze masz: ${entry.moves.join(' / ')}`);
      } else {
        say('bad', `✗ ${ply.san} to nie ruch z Twojego repertuaru. Spróbuj jeszcze raz.`);
      }
      return false;
    }

    // No repertoire move here yet: let the engine and the database judge it.
    const cur = [...plies, ply];
    setPlies(cur);
    setPhase('checking');
    setArrows([]);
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
    const bestSan = b.bestMove ? uciToSan(before, b.bestMove) : null;
    const total = exp ? games(exp) : 0;
    const mine = exp?.moves.find((m) => m.san === ply.san);
    const share = total ? Math.round(((mine ? games(mine) : 0) / total) * 100) : null;
    const top = exp?.moves[0];
    const punishing = trap?.fen === before;

    if (bestSan && bestSan !== ply.san && loss >= (punishing ? 80 : 120)) {
      setPlies(cur.slice(0, -1));
      setPhase('user');
      setWrong((w) => w + 1);
      setScore((sc) => ({ ...sc, bad: sc.bad + 1 }));
      if (b.bestMove) setArrows([arrowFromUci(b.bestMove, BLUE)]);
      say(
        'bad',
        punishing
          ? `✗ ${ply.san} nie wykorzystuje błędu przeciwnika (${formatEval(a)}). Najlepiej: ${bestSan}.`
          : `✗ ${ply.san} traci ok. ${(loss / 100).toFixed(1)} pionka (${formatEval(a)}). Lepiej: ${bestSan}${
              top && top.san !== bestSan ? `, najpopularniejszy: ${top.san}` : ''
            }.`,
      );
      return;
    }

    const key = posKey(before);
    // Only auto-save moves the engine considers (nearly) best; dubious ones need a manual click.
    const autoSave = s.autoSaveNew && loss < 50;
    say(
      punishing ? 'trap' : 'good',
      `${punishing ? '🎯 Ukarane! ' : '✓ '}${ply.san} – nowy ruch${share !== null ? ` (${share}% graczy)` : ''}, ocena ${formatEval(a)}.${
        bestSan && bestSan !== ply.san ? ` Silnik woli ${bestSan}.` : ''
      }${autoSave ? ' Zapisano w repertuarze.' : ''}`,
    );
    if (autoSave) addMove(color, key, ply.san, false, baseRef.current.opening?.id);
    else setPendingSave({ key, san: ply.san });
    setTrap(null);
    next(cur, id);
  }

  async function hint() {
    if (phase !== 'user') return;
    const entry = getEntry(color, posKey(fen));
    if (entry) {
      if (wrong === 0) {
        recordResult(color, posKey(fen), false);
        setScore((s) => ({ ...s, bad: s.bad + 1 }));
      }
      setWrong((w) => Math.max(w, 1));
      setArrows(arrowsForSans(fen, entry.moves, GREEN));
      return;
    }
    const s = getSettings();
    const [a, exp] = await Promise.all([engine.analyze(fen, s.engineDepth), fetchExplorer(fen, s).catch(() => null)]);
    const list: Arrow[] = [];
    if (exp?.moves[0]) list.push(...arrowsForSans(fen, [exp.moves[0].san], GREEN));
    if (a.bestMove) list.push(arrowFromUci(a.bestMove, BLUE));
    setArrows(list);
    say('info', `Podpowiedź: zielona strzałka = najpopularniejszy ruch${exp?.moves[0] ? ` (${exp.moves[0].san})` : ''}, niebieska = najlepszy wg Stockfisha.`);
  }

  function undo() {
    run.current++;
    let cur = plies.slice(0, -1);
    const floor = base.line;
    while (cur.length > floor.length && turnColor(fenOf(cur)) !== color) cur = cur.slice(0, -1);
    if (cur.length < floor.length) cur = floor;
    setPlies(cur);
    setArrows([]);
    setTrap(null);
    setWrong(0);
    next(cur, run.current);
  }

  const status =
    phase === 'user'
      ? trap?.fen === fen
        ? 'Twój ruch – ukarz błąd!'
        : 'Twój ruch'
      : phase === 'opponent'
        ? 'Przeciwnik myśli…'
        : phase === 'checking'
          ? 'Stockfish sprawdza Twój ruch…'
          : 'Koniec linii';

  return (
    <div className="layout">
      <div className="board-col">
        {showEval ? <EvalBar analysis={analysis} orientation={color} /> : null}
        <Board
          fen={fen}
          orientation={color}
          canMove={phase === 'user'}
          arrows={arrows}
          lastMove={plies.at(-1)?.uci}
          onMove={onMove}
        />
        <div className="row">
          <button className="primary" onClick={() => start(pickStart())}>
            Nowa linia
          </button>
          <button onClick={hint} disabled={phase !== 'user'}>
            Podpowiedź
          </button>
          <button onClick={undo} disabled={plies.length <= base.line.length}>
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
            Grasz {color === 'white' ? 'białymi' : 'czarnymi'} · dobrze: {score.ok} · błędy: {score.bad} · repertuar: {stats.total} pozycji,{' '}
            {stats.due} do powtórki
          </div>
          {pendingSave ? (
            <div className="notice">
              Zapisać <b>{pendingSave.san}</b> w repertuarze?{' '}
              <button onClick={() => (addMove(color, pendingSave.key, pendingSave.san, false, base.opening?.id), setPendingSave(null))}>Zapisz</button>
            </div>
          ) : null}
        </div>
        <div className="card log">
          {log.length === 0 ? <div className="muted">Przeciwnik gra najpopularniejsze ruchy z bazy partii.</div> : null}
          {log.map((f) => (
            <div key={f.id} className={`fb fb-${f.kind}`}>
              {f.text}
            </div>
          ))}
        </div>
        <div className="card muted small">
          <b>Jak to działa:</b> przeciwnik losuje ruchy proporcjonalnie do ich popularności (min. {Math.round(settings.minShare * 100)}%
          partii). Jeśli masz ruch w repertuarze – musisz go zagrać. Jeśli nie – Stockfish ocenia Twój ruch, a dobry ruch trafia do
          repertuaru. Gdy przeciwnik zagra popularny błąd (np. wpadnie w pułapkę gambitu), dostaniesz ostrzeżenie ⚠️ i musisz znaleźć
          najlepszą karę.
        </div>
      </div>
    </div>
  );
}
