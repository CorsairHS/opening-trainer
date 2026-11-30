import { useMemo, useState } from 'react';
import type { Arrow } from 'react-chessboard';
import { Board } from '../components/Board';
import { EvalBar } from '../components/EvalBar';
import { ExplorerPanel } from '../components/ExplorerPanel';
import { MoveList } from '../components/MoveList';
import { fenOf, playSan, posKey, sanSquares, tryMove, turnColor, uciToSan, type Color, type Ply } from '../lib/chess';
import { formatEval } from '../lib/engine';
import { useAnalysis, useExplorer } from '../lib/hooks';
import type { Opening } from '../lib/openings';
import { openingLine } from '../lib/openings';
import { addMove, openingStats, removeMove, repStats, useRepertoire } from '../lib/repertoire';
import { useSettings } from '../lib/settings';

interface Props {
  color: Color;
  /** Opening whose start line the builder opens on; new moves are filed under it. */
  opening: Opening | null;
  onTrain: (line: Ply[]) => void;
}

export function RepertoireView({ color, opening, onTrain }: Props) {
  const settings = useSettings();
  const rep = useRepertoire();
  const [line, setLine] = useState<Ply[]>(() => (opening ? openingLine(opening) : []));
  const [cursor, setCursor] = useState(line.length);
  const op = opening?.id;
  const [conflict, setConflict] = useState<{ key: string; san: string } | null>(null);

  const plies = line.slice(0, cursor);
  const fen = fenOf(plies);
  const key = posKey(fen);
  const myTurn = turnColor(fen) === color;
  const entry = rep[color][key];
  const explorer = useExplorer(fen, settings);
  const analysis = useAnalysis(fen, settings.engineDepth);
  const stats = op ? openingStats(color, op) : repStats(color);

  function play(ply: Ply) {
    setConflict(null);
    if (myTurn) {
      if (!entry) addMove(color, key, ply.san, true, op);
      else if (!entry.moves.includes(ply.san)) setConflict({ key, san: ply.san });
    }
    if (line[cursor]?.san === ply.san) setCursor(cursor + 1);
    else {
      setLine([...plies, ply]);
      setCursor(cursor + 1);
    }
  }

  const arrows = useMemo(() => {
    const a: Arrow[] = [];
    if (myTurn && entry) {
      for (const san of entry.moves) {
        const sq = sanSquares(fen, san);
        if (sq) a.push({ startSquare: sq[0], endSquare: sq[1], color: 'rgba(40, 170, 80, 0.85)' });
      }
    }
    if (analysis?.bestMove) {
      const from = analysis.bestMove.slice(0, 2);
      const to = analysis.bestMove.slice(2, 4);
      if (!a.some((x) => x.startSquare === from && x.endSquare === to))
        a.push({ startSquare: from, endSquare: to, color: 'rgba(60, 120, 230, 0.6)' });
    }
    return a;
  }, [fen, entry, myTurn, analysis]);

  const bestSan = analysis?.bestMove ? uciToSan(fen, analysis.bestMove) : null;

  return (
    <div className="layout">
      <div className="board-col">
        <EvalBar analysis={analysis} orientation={color} />
        <Board
          fen={fen}
          orientation={color}
          canMove
          arrows={arrows}
          lastMove={plies.at(-1)?.uci}
          onMove={(from, to) => {
            const ply = tryMove(fen, from, to);
            if (ply) play(ply);
            return !!ply;
          }}
        />
        <div className="row">
          <button onClick={() => setCursor(0)} disabled={!cursor}>
            ⏮
          </button>
          <button onClick={() => setCursor(cursor - 1)} disabled={!cursor}>
            ◀
          </button>
          <button onClick={() => setCursor(cursor + 1)} disabled={cursor >= line.length}>
            ▶
          </button>
          <button className="primary" onClick={() => onTrain(plies)}>
            Trenuj od tej pozycji
          </button>
        </div>
        <MoveList plies={line} current={cursor} onJump={setCursor} />
      </div>

      <div className="side-col">
        <div className="card">
          <div className="card-title">
            {opening ? opening.name : `Repertuar ${color === 'white' ? 'białymi' : 'czarnymi'}`}
            <span className="muted">
              {' '}
              · {stats.total} pozycji · {stats.due} do powtórki
            </span>
          </div>
          {myTurn ? (
            entry ? (
              <div>
                Twój ruch tutaj:{' '}
                {entry.moves.map((m, i) => (
                  <span key={m} className="chip">
                    {i === 0 ? '★ ' : ''}
                    {m}
                    {i > 0 ? (
                      <button className="link" title="Ustaw jako główny" onClick={() => addMove(color, key, m, true)}>
                        ↑
                      </button>
                    ) : null}
                    <button className="link" title="Usuń z repertuaru" onClick={() => removeMove(color, key, m)}>
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="muted">
                Twój ruch. Zagraj go na planszy albo kliknij w tabeli – zostanie zapisany w repertuarze.
              </div>
            )
          ) : (
            <div className="muted">Ruch przeciwnika – sprawdź popularne odpowiedzi i przygotuj się na każdą (✓ = masz odpowiedź).</div>
          )}
          {conflict ? (
            <div className="notice">
              Masz już tu inny ruch. Co zrobić z <b>{conflict.san}</b>?{' '}
              <button onClick={() => (addMove(color, conflict.key, conflict.san, true), setConflict(null))}>Zastąp jako główny</button>{' '}
              <button onClick={() => (addMove(color, conflict.key, conflict.san), setConflict(null))}>Dodaj jako alternatywę</button>
            </div>
          ) : null}
          <div className="engine-line">
            Stockfish: <b>{formatEval(analysis)}</b>
            {bestSan ? (
              <>
                {' '}
                · najlepszy ruch <b>{bestSan}</b>
              </>
            ) : null}
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            Najpopularniejsze ruchy{' '}
            <span className="muted">
              ({settings.source === 'lichess' ? `Lichess ${settings.ratings.join('/')}` : 'mistrzowie'})
            </span>
          </div>
          <ExplorerPanel
            {...explorer}
            starred={myTurn ? entry?.moves : []}
            prepared={
              myTurn
                ? undefined
                : (san) => {
                    const p = playSan(fen, san);
                    return !!p && !!rep[color][posKey(p.fen)];
                  }
            }
            onPick={(san) => {
              const p = playSan(fen, san);
              if (p) play(p);
            }}
          />
        </div>
      </div>
    </div>
  );
}
