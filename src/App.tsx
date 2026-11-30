import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Color, Ply } from './lib/chess';
import { handleRedirect, useAuth } from './lib/auth';
import { activeOpenings, pickTrainingOpening, useMyOpenings } from './lib/myOpenings';
import { openingById, openingLine, type Opening } from './lib/openings';
import { useSettings } from './lib/settings';
import { toggleTheme, useTheme } from './lib/theme';
import { OpeningSelect } from './components/OpeningSelect';
import { OpeningsView } from './views/OpeningsView';
import { RepertoireView } from './views/RepertoireView';
import { SettingsView } from './views/SettingsView';
import { TrainView, type TrainStart } from './views/TrainView';

type Tab = 'openings' | 'train' | 'repertoire' | 'settings';
type PerColor = Record<Color, string | null>;
const NONE: PerColor = { white: null, black: null };
const FREE: TrainStart = { line: [], opening: null };

const icon = (d: string): ReactNode => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'openings', label: 'Otwarcia', icon: icon('M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z') },
  { id: 'train', label: 'Trening', icon: icon('M13 3 5 13h6l-1 8 9-11h-6z') },
  { id: 'repertoire', label: 'Repertuar', icon: icon('M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6') },
  { id: 'settings', label: 'Ustawienia', icon: icon('M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4') },
];

/** The opening with this id, if it belongs to the given colour. */
const ownOpening = (id: string | null, color: Color): Opening | null => {
  const o = openingById(id);
  return o && o.color === color ? o : null;
};

export function App() {
  const [tab, setTab] = useState<Tab>('openings');
  const [color, setColor] = useState<Color>(() => (localStorage.getItem('ot-color') as Color) || 'white');
  /** Opening the trainer is pinned to, per colour (null = random among active ones). */
  const [focus, setFocus] = useState<PerColor>(NONE);
  /** Opening the repertoire builder starts from, per colour. */
  const [building, setBuilding] = useState<PerColor>(NONE);
  /** One-off training start chosen in the builder ("train from this position"). */
  const [trainFrom, setTrainFrom] = useState<TrainStart | null>(null);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const { token } = useAuth();
  const settings = useSettings();
  const theme = useTheme();
  useMyOpenings();

  useEffect(() => {
    handleRedirect().then(setAuthMsg);
  }, []);

  function go(next: Tab) {
    setTab(next);
    window.scrollTo(0, 0);
  }

  function pickColor(c: Color) {
    setColor(c);
    setTrainFrom(null);
    try {
      localStorage.setItem('ot-color', c);
    } catch {
      /* ignore */
    }
  }

  const mine = activeOpenings(color);
  const focused = ownOpening(focus[color], color);
  const built = ownOpening(building[color], color);
  const withCurrent = (o: Opening | null) => (o && !mine.includes(o) ? [...mine, o] : mine);

  const pickStart = useCallback((): TrainStart => {
    if (trainFrom) return trainFrom;
    const o = ownOpening(focus[color], color) ?? pickTrainingOpening(color);
    return o ? { line: openingLine(o), opening: o } : FREE;
  }, [color, focus, trainFrom]);

  function train(id: string | null) {
    setFocus((f) => ({ ...f, [color]: id }));
    setTrainFrom(null);
    go('train');
  }

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => go('openings')} aria-label="Opening Trainer, strona główna">
          <span className="brand-mark" aria-hidden="true">
            ♞
          </span>
          <span className="brand-name">Opening Trainer</span>
        </button>
        <nav className="tabs" aria-label="Główna nawigacja">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
        <div className="topbar-tools">
          {tab !== 'settings' ? (
            <div className="segmented" role="group" aria-label="Kolor, którym grasz">
              <button className={color === 'white' ? 'on' : ''} onClick={() => pickColor('white')} aria-pressed={color === 'white'}>
                <span className="dot white" /> Białe
              </button>
              <button className={color === 'black' ? 'on' : ''} onClick={() => pickColor('black')} aria-pressed={color === 'black'}>
                <span className="dot black" /> Czarne
              </button>
            </div>
          ) : null}
          <button className="icon-btn theme" onClick={toggleTheme} title={theme === 'dark' ? 'Włącz jasny motyw' : 'Włącz ciemny motyw'} aria-label="Przełącz motyw">
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </header>

      {authMsg ? <div className="notice error">{authMsg}</div> : null}
      {!token && settings.source === 'lichess' && (tab === 'train' || tab === 'repertoire') ? (
        <div className="notice">
          Aby korzystać z ruchów graczy Lichess (gambity, pułapki) <button onClick={() => go('settings')}>zaloguj się przez Lichess</button> albo
          przełącz bazę na „Mistrzowie” w ustawieniach.
        </div>
      ) : null}

      <main>
        {tab === 'openings' ? (
          <OpeningsView
            color={color}
            onTrain={train}
            onBuild={(id) => {
              setBuilding((b) => ({ ...b, [color]: id }));
              go('repertoire');
            }}
          />
        ) : null}

        {tab === 'train' ? (
          <>
            <div className="context-bar">
              {trainFrom ? (
                <>
                  <span>
                    Trening od pozycji wybranej w repertuarze{trainFrom.opening ? ` (${trainFrom.opening.name})` : ''}.
                  </span>
                  <button onClick={() => setTrainFrom(null)}>Wróć do moich otwarć</button>
                </>
              ) : mine.length || focused ? (
                <OpeningSelect
                  label="Trenujesz"
                  value={focused?.id ?? null}
                  options={withCurrent(focused)}
                  emptyLabel={`Losowo z moich otwarć (${mine.length})`}
                  onChange={(id) => setFocus((f) => ({ ...f, [color]: id }))}
                />
              ) : (
                <>
                  <span className="muted">Nie masz jeszcze otwarć {color === 'white' ? 'białymi' : 'czarnymi'}, więc trening startuje od pozycji początkowej.</span>
                  <button onClick={() => go('openings')}>Wybierz otwarcia</button>
                </>
              )}
            </div>
            <TrainView color={color} pickStart={pickStart} />
          </>
        ) : null}

        {tab === 'repertoire' ? (
          <>
            <div className="context-bar">
              <OpeningSelect
                label="Budujesz"
                value={built?.id ?? null}
                options={withCurrent(built)}
                emptyLabel="Od pozycji startowej"
                onChange={(id) => setBuilding((b) => ({ ...b, [color]: id }))}
              />
              {!mine.length ? <button onClick={() => go('openings')}>Wybierz otwarcia</button> : null}
            </div>
            <RepertoireView
              key={`${color}:${built?.id ?? ''}`}
              color={color}
              opening={built}
              onTrain={(line: Ply[]) => {
                setTrainFrom({ line, opening: built });
                go('train');
              }}
            />
          </>
        ) : null}

        {tab === 'settings' ? <SettingsView /> : null}
      </main>
    </div>
  );
}
