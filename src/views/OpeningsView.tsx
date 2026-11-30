import { useMemo, useState } from 'react';
import { CatalogCard, MyOpeningCard } from '../components/OpeningCard';
import type { Color } from '../lib/chess';
import { activate, activeOpenings, deactivate, useMyOpenings } from '../lib/myOpenings';
import { GROUPS, openingLine, searchOpenings } from '../lib/openings';

interface Props {
  color: Color;
  /** Train one opening, or all active ones when `id` is null. */
  onTrain: (id: string | null) => void;
  onExplore: (id: string) => void;
}

export function OpeningsView({ color, onTrain, onExplore }: Props) {
  const ids = useMyOpenings();
  const [query, setQuery] = useState('');
  const [gambitsOnly, setGambitsOnly] = useState(false);

  const mine = activeOpenings(color);
  const side = color === 'white' ? 'białymi' : 'czarnymi';

  const found = useMemo(
    () => searchOpenings(color, query).filter((o) => !gambitsOnly || o.gambit),
    [color, query, gambitsOnly],
  );
  const groups = GROUPS.filter((g) => g.color === color)
    .map((g) => ({ ...g, items: found.filter((o) => o.group === g.id) }))
    .filter((g) => g.items.length);

  return (
    <div className="openings">
      <section className="hero">
        <div className="hero-text">
          <div className="eyebrow">Twoje otwarcia {side}</div>
          <h1>{mine.length ? 'Co dziś ćwiczymy?' : 'Wybierz, co chcesz grać'}</h1>
          <p className="muted">
            {mine.length
              ? 'Partia zaczyna się od początku: strzałki prowadzą Cię ruchami otwarcia, a potem przeciwnik odpowiada tak, jak grają prawdziwi gracze.'
              : `Dodaj z katalogu otwarcia, które chcesz grać ${side}. Trening poprowadzi Cię ich ruchami od pierwszego posunięcia.`}
          </p>
          <div className="hero-actions">
            <button className="primary big" onClick={() => onTrain(null)}>
              {mine.length ? 'Trenuj moje otwarcia' : 'Trenuj od pozycji startowej'}
            </button>
            {!mine.length ? (
              <a className="btn" href="#katalog">
                Przeglądaj katalog
              </a>
            ) : null}
          </div>
        </div>
        <dl className="hero-stats">
          <div>
            <dt>Moje otwarcia</dt>
            <dd>{mine.length}</dd>
          </div>
        </dl>
      </section>

      {mine.length ? (
        <section>
          <div className="section-head">
            <h2>Moje otwarcia</h2>
          </div>
          <div className="ocard-grid">
            {mine.map((o) => (
              <MyOpeningCard
                key={o.id}
                opening={o}
                line={openingLine(o)}
                onTrain={() => onTrain(o.id)}
                onExplore={() => onExplore(o.id)}
                onRemove={() => deactivate(o.id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section id="katalog">
        <div className="section-head">
          <h2>Katalog otwarć {color === 'white' ? 'dla białych' : 'dla czarnych'}</h2>
          <div className="catalog-tools">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Szukaj: nazwa, ECO lub ruchy"
              aria-label="Szukaj otwarcia"
            />
            <button className={`chip-toggle ${gambitsOnly ? 'on' : ''}`} onClick={() => setGambitsOnly(!gambitsOnly)} aria-pressed={gambitsOnly}>
              Tylko gambity
            </button>
          </div>
        </div>
        {groups.length === 0 ? <div className="empty">Nic nie pasuje do wyszukiwania.</div> : null}
        {groups.map((g) => (
          <div key={g.id} className="catalog-group">
            <div className="group-head">
              <h3>{g.title}</h3>
              <span className="muted small">{g.hint}</span>
            </div>
            <div className="ocard-grid">
              {g.items.map((o) => {
                const active = ids.includes(o.id);
                return (
                  <CatalogCard
                    key={o.id}
                    opening={o}
                    line={openingLine(o)}
                    active={active}
                    onToggle={() => (active ? deactivate(o.id) : activate(o.id))}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
