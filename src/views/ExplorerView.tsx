import { useMemo, useState } from 'react';
import type { Arrow } from 'react-chessboard';
import { Board } from '../components/Board';
import { EvalBar } from '../components/EvalBar';
import { ExplorerPanel } from '../components/ExplorerPanel';
import { MoveList } from '../components/MoveList';
import { fenOf, playSan, tryMove, uciToSan, type Color, type Ply } from '../lib/chess';
import { formatEval } from '../lib/engine';
import { useAnalysis, useExplorer } from '../lib/hooks';
import { openingLine, type Opening } from '../lib/openings';
import { useSettings } from '../lib/settings';

interface Props {
  color: Color;
  /** Opening whose start line the explorer opens on. */
  opening: Opening | null;
  /** Train with the current line as the guided opening line. */
  onTrain: (line: Ply[]) => void;
}

/** Free analysis board: popular moves from the database and Stockfish's evaluation. Nothing is saved. */
export function ExplorerView({ color, opening, onTrain }: Props) {
  const settings = useSettings();
  const [line, setLine] = useState<Ply[]>(() => (opening ? openingLine(opening) : []));
  const [cursor, setCursor] = useState(line.length);

  const plies = line.slice(0, cursor);
  const fen = fenOf(plies);
  const explorer = useExplorer(fen, settings);
  const analysis = useAnalysis(fen, settings.engineDepth);
  const bestSan = analysis?.bestMove ? uciToSan(fen, analysis.bestMove) : null;

  function play(ply: Ply) {
    if (line[cursor]?.san === ply.san) setCursor(cursor + 1);
    else {
      setLine([...plies, ply]);
      setCursor(cursor + 1);
    }
  }

  const arrows = useMemo<Arrow[]>(
    () =>
      analysis?.bestMove
        ? [{ startSquare: analysis.bestMove.slice(0, 2), endSquare: analysis.bestMove.slice(2, 4), color: 'rgba(60, 120, 230, 0.7)' }]
        : [],
    [analysis],
  );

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
          <button onClick={() => setCursor(0)} disabled={!cursor} aria-label="Na początek">
            ⏮
          </button>
          <button onClick={() => setCursor(cursor - 1)} disabled={!cursor} aria-label="Ruch wstecz">
            ◀
          </button>
          <button onClick={() => setCursor(cursor + 1)} disabled={cursor >= line.length} aria-label="Ruch naprzód">
            ▶
          </button>
          <button className="primary" onClick={() => onTrain(plies)} disabled={!plies.length}>
            Trenuj tę linię
          </button>
        </div>
        <MoveList plies={line} current={cursor} onJump={setCursor} />
      </div>

      <div className="side-col">
        <div className="card">
          <div className="card-title">{opening ? opening.name : 'Eksplorator'}</div>
          <div className="engine-line">
            Stockfish: <b>{formatEval(analysis)}</b>
            {bestSan ? (
              <>
                {' '}
                · najlepszy ruch <b>{bestSan}</b>
              </>
            ) : null}
          </div>
          <div className="muted small">
            Graj ruchy na planszy albo klikaj w tabeli. „Trenuj tę linię” uruchomi trening od początku partii, prowadząc Cię strzałkami tą
            linią.
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            Najpopularniejsze ruchy{' '}
            <span className="muted">({settings.source === 'lichess' ? `Lichess ${settings.ratings.join('/')}` : 'mistrzowie'})</span>
          </div>
          <ExplorerPanel
            {...explorer}
            starred={bestSan ? [bestSan] : []}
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
