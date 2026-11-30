import { useMemo, useState } from 'react';
import { CatalogCard, MyOpeningCard } from '../components/OpeningCard';
import type { Color } from '../lib/chess';
import { activate, activeOpenings, deactivate, useMyOpenings } from '../lib/myOpenings';
import { GROUPS, openingLine, searchOpenings } from '../lib/openings';
import { openingStats, repStats, useRepertoire } from '../lib/repertoire';

interface Props {
  color: Color;
  /** Train one opening, or all active ones when `id` is null. */
  onTrain: (id: string | null) => void;
  onBuild: (id: string) => void;
}

export function OpeningsView({ color, onTrain, onBuild }: Props) {
  const ids = useMyOpenings();
  useRepertoire(); // re-render when progress changes
  const [query, setQuery] = useState('');
  const [gambitsOnly, setGambitsOnly] = useState(false);

  const mine = activeOpenings(color);
  const stats = repStats(color);
  const loose = openingStats(color, null).total;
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
          <div className="eyebrow">Twój repertuar {side}</div>
          <h1>{mine.length ? 'Co dziś ćwiczymy?' : 'Wybierz, co chcesz grać'}</h1>
          <p className="muted">
            {mine.length
              ? 'Trening losuje linie z Twoich otwarć, a przeciwnik odpowiada tak, jak grają prawdziwi gracze.'
              : `Dodaj z katalogu otwarcia, które chcesz grać ${side}. Od nich zaczną się Twoje treningi.`}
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
            <dt>Otwarcia</dt>
            <dd>{mine.length}</dd>
          </div>
          <div>
            <dt>Pozycje</dt>
            <dd>{stats.total}</dd>
          </div>
          <div className={stats.due ? 'hot' : ''}>
            <dt>Do powtórki</dt>
            <dd>{stats.due}</dd>
          </div>
        </dl>
      </section>

      {mine.length ? (
        <section>
          <div className="section-head">
            <h2>Moje otwarcia</h2>
            {loose ? <span className="muted small">+ {loose} pozycji bez przypisanego otwarcia</span> : null}
          </div>
          <div className="ocard-grid">
            {mine.map((o) => (
              <MyOpeningCard
                key={o.id}
                opening={o}
                line={openingLine(o)}
                stats={openingStats(color, o.id)}
                onTrain={() => onTrain(o.id)}
                onBuild={() => onBuild(o.id)}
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
