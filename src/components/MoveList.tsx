import type { Ply } from '../lib/chess';

export function MoveList({ plies, current, onJump }: { plies: Ply[]; current?: number; onJump?: (n: number) => void }) {
  if (!plies.length) return <div className="moves muted">Pozycja startowa</div>;
  return (
    <div className="moves">
      {plies.map((p, i) => (
        <span key={i}>
          {i % 2 === 0 ? <span className="num">{i / 2 + 1}.</span> : null}
          <button
            className={`mv ${current === i + 1 ? 'active' : ''}`}
            onClick={() => onJump?.(i + 1)}
            disabled={!onJump}
          >
            {p.san}
          </button>
        </span>
      ))}
    </div>
  );
}
