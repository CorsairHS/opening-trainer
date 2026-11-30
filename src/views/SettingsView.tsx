import { useState } from 'react';
import { login, setToken, useAuth } from '../lib/auth';
import { RATING_BUCKETS, SPEEDS, updateSettings, useSettings } from '../lib/settings';

const SPEED_PL: Record<string, string> = { bullet: 'bullet', blitz: 'blitz', rapid: 'rapid', classical: 'klasyczne' };

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function SettingsView() {
  const s = useSettings();
  const { token, user } = useAuth();
  const [manual, setManual] = useState('');

  return (
    <div className="settings">
      <section className="card">
        <div className="card-title">Konto Lichess</div>
        <p className="muted small">
          Baza partii zwykłych graczy z Lichess (najlepsza do nauki pułapek i gambitów) wymaga zalogowania. Baza mistrzów działa bez
          logowania. Token zostaje tylko w Twojej przeglądarce.
        </p>
        {token ? (
          <div className="row">
            <span>
              Zalogowano{user ? (
                <>
                  {' '}
                  jako <b>{user}</b>
                </>
              ) : null}
              .
            </span>
            <button onClick={() => setToken(null)}>Wyloguj</button>
          </div>
        ) : (
          <>
            <button className="primary" onClick={() => login()}>
              Zaloguj przez Lichess
            </button>
            <details>
              <summary className="small">…albo wklej osobisty token API</summary>
              <p className="small muted">
                Utwórz token na lichess.org/account/oauth/token (bez żadnych uprawnień) i wklej go tutaj.
              </p>
              <div className="row">
                <input value={manual} onChange={(e) => setManual(e.target.value.trim())} placeholder="lip_…" />
                <button disabled={!manual} onClick={() => setToken(manual)}>
                  Zapisz
                </button>
              </div>
            </details>
          </>
        )}
      </section>

      <section className="card">
        <div className="card-title">Baza ruchów</div>
        <div className="row">
          <label>
            <input type="radio" checked={s.source === 'lichess'} onChange={() => updateSettings({ source: 'lichess' })} /> Gracze
            Lichess
          </label>
          <label>
            <input type="radio" checked={s.source === 'masters'} onChange={() => updateSettings({ source: 'masters' })} /> Mistrzowie
            (2200+ OTB)
          </label>
        </div>
        {s.source === 'lichess' ? (
          <>
            <div className="small muted">Ranking przeciwników:</div>
            <div className="row wrap">
              {RATING_BUCKETS.map((r) => (
                <label key={r} className="chip-check">
                  <input
                    type="checkbox"
                    checked={s.ratings.includes(r)}
                    onChange={() => {
                      const ratings = toggle(s.ratings, r).sort((a, b) => a - b);
                      if (ratings.length) updateSettings({ ratings });
                    }}
                  />
                  {r === 0 ? '<1000' : r === 2500 ? '2500+' : r}
                </label>
              ))}
            </div>
            <div className="small muted">Tempo:</div>
            <div className="row wrap">
              {SPEEDS.map((sp) => (
                <label key={sp} className="chip-check">
                  <input
                    type="checkbox"
                    checked={s.speeds.includes(sp)}
                    onChange={() => {
                      const speeds = toggle(s.speeds, sp);
                      if (speeds.length) updateSettings({ speeds });
                    }}
                  />
                  {SPEED_PL[sp]}
                </label>
              ))}
            </div>
          </>
        ) : null}
      </section>

      <section className="card">
        <div className="card-title">Trening</div>
        <label className="slider">
          Przeciwnik gra ruchy z min. <b>{Math.round(s.minShare * 100)}%</b> partii
          <input
            type="range"
            min={1}
            max={25}
            value={Math.round(s.minShare * 100)}
            onChange={(e) => updateSettings({ minShare: Number(e.target.value) / 100 })}
          />
        </label>
        <label className="slider">
          Długość linii: <b>{s.maxPly / 2}</b> ruchów
          <input type="range" min={4} max={40} step={2} value={s.maxPly} onChange={(e) => updateSettings({ maxPly: Number(e.target.value) })} />
        </label>
        <label className="slider">
          Głębokość Stockfisha: <b>{s.engineDepth}</b>
          <input
            type="range"
            min={8}
            max={22}
            value={s.engineDepth}
            onChange={(e) => updateSettings({ engineDepth: Number(e.target.value) })}
          />
        </label>
        <label>
          <input type="checkbox" checked={s.liveHints} onChange={(e) => updateSettings({ liveHints: e.target.checked })} /> Podpowiedzi na
          żywo: pokazuj najlepszy ruch Stockfisha i najczęstszą odpowiedź przeciwnika
        </label>
      </section>
    </div>
  );
}
