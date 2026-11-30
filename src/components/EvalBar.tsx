import { formatEval, type Analysis } from '../lib/engine';

/** Horizontal evaluation bar; white share grows with White's advantage. */
export function EvalBar({ analysis, orientation }: { analysis: Analysis | null; orientation: 'white' | 'black' }) {
  const cp = analysis ? analysis.score : 0;
  const whitePct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1);
  return (
    <div className={`evalbar ${orientation === 'black' ? 'flip' : ''}`} title="Ocena Stockfisha (z perspektywy białych)">
      <div className="evalbar-white" style={{ width: `${whitePct}%` }} />
      <span className="evalbar-text">
        {formatEval(analysis)}
        {analysis ? <small> · głęb. {analysis.depth}</small> : null}
      </span>
    </div>
  );
}
