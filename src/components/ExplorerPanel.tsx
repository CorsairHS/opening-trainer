import { games, type ExplorerResult } from '../lib/explorer';

interface Props {
  result: ExplorerResult | null;
  loading: boolean;
  error: string | null;
  /** SAN moves to mark with a star (e.g. the engine's best move). */
  starred?: string[];
  /** SAN moves to mark as "prepared" (you have an answer after them). */
  prepared?: (san: string) => boolean;
  onPick?: (san: string) => void;
}

const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));

export function ExplorerPanel({ result, loading, error, starred = [], prepared, onPick }: Props) {
  if (error) return <div className="notice error">{error}</div>;
  if (loading || !result) return <div className="muted">Ładowanie bazy partii…</div>;
  const total = games(result);
  if (!result.moves.length) return <div className="muted">Brak partii z tej pozycji w bazie.</div>;
  return (
    <div className="explorer">
      {result.opening ? (
        <div className="opening-name">
          <b>{result.opening.eco}</b> {result.opening.name}
        </div>
      ) : null}
      <table>
        <thead>
          <tr>
            <th>Ruch</th>
            <th>%</th>
            <th>Partie</th>
            <th>Biały / remis / czarny</th>
          </tr>
        </thead>
        <tbody>
          {result.moves.map((m) => {
            const g = games(m);
            const pct = (x: number) => (g ? (x / g) * 100 : 0);
            return (
              <tr key={m.uci} onClick={() => onPick?.(m.san)} className={onPick ? 'clickable' : ''}>
                <td className="san">
                  {starred.includes(m.san) ? <span className="star">★ </span> : null}
                  {m.san}
                  {prepared?.(m.san) ? <span className="prep" title="Masz przygotowaną odpowiedź"> ✓</span> : null}
                </td>
                <td>{total ? Math.round((g / total) * 100) : 0}%</td>
                <td className="muted">{fmt(g)}</td>
                <td>
                  <div className="wdl">
                    <span className="w" style={{ width: `${pct(m.white)}%` }}>
                      {pct(m.white) > 14 ? Math.round(pct(m.white)) : ''}
                    </span>
                    <span className="d" style={{ width: `${pct(m.draws)}%` }}>
                      {pct(m.draws) > 14 ? Math.round(pct(m.draws)) : ''}
                    </span>
                    <span className="b" style={{ width: `${pct(m.black)}%` }}>
                      {pct(m.black) > 14 ? Math.round(pct(m.black)) : ''}
                    </span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
