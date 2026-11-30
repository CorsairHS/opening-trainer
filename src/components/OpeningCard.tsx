import { fenOf, type Ply } from '../lib/chess';
import { formatMoves, type Opening } from '../lib/openings';
import { MiniBoard } from './MiniBoard';

function Meta({ opening }: { opening: Opening }) {
  return (
    <div className="ocard-meta">
      <span className="eco">{opening.eco}</span>
      {opening.gambit ? <span className="tag-gambit">gambit</span> : null}
    </div>
  );
}

/** Card for an opening the player already plays: shortcuts to train or explore it. */
export function MyOpeningCard({
  opening,
  line,
  onTrain,
  onExplore,
  onRemove,
}: {
  opening: Opening;
  line: Ply[];
  onTrain: () => void;
  onExplore: () => void;
  onRemove: () => void;
}) {
  return (
    <article className="ocard mine">
      <MiniBoard fen={fenOf(line)} orientation={opening.color} />
      <div className="ocard-body">
        <div className="ocard-head">
          <Meta opening={opening} />
          <button className="icon-btn" onClick={onRemove} title="Usuń z moich otwarć" aria-label={`Usuń ${opening.name} z moich otwarć`}>
            ✕
          </button>
        </div>
        <h3>{opening.name}</h3>
        <div className="ocard-moves">{formatMoves(opening.moves)}</div>
        <p className="ocard-blurb">{opening.blurb}</p>
        <div className="ocard-actions">
          <button className="primary" onClick={onTrain}>
            Trenuj
          </button>
          <button onClick={onExplore}>Eksploruj</button>
        </div>
      </div>
    </article>
  );
}

/** Card for an opening in the catalogue. */
export function CatalogCard({
  opening,
  line,
  active,
  onToggle,
}: {
  opening: Opening;
  line: Ply[];
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <article className={`ocard catalog ${active ? 'is-active' : ''}`}>
      <MiniBoard fen={fenOf(line)} orientation={opening.color} />
      <div className="ocard-body">
        <Meta opening={opening} />
        <h3>{opening.name}</h3>
        <div className="ocard-moves">{formatMoves(opening.moves)}</div>
        <p className="ocard-blurb">{opening.blurb}</p>
        <div className="ocard-actions">
          <button className={active ? 'added' : 'primary'} onClick={onToggle} aria-pressed={active}>
            {active ? '✓ W moich otwarciach' : '+ Dodaj do moich'}
          </button>
        </div>
      </div>
    </article>
  );
}
