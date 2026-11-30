import { useSyncExternalStore } from 'react';

export type Source = 'lichess' | 'masters';

export interface Settings {
  source: Source;
  ratings: number[];
  speeds: string[];
  /** Minimum share (0-1) of games for an opponent move to be played in training. */
  minShare: number;
  /** Stop a training line after this many half-moves. */
  maxPly: number;
  engineDepth: number;
  /** Show Stockfish's best move and the most common opponent reply while training. */
  liveHints: boolean;
}

export const RATING_BUCKETS = [0, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500];
export const SPEEDS = ['bullet', 'blitz', 'rapid', 'classical'];

const DEFAULTS: Settings = {
  source: 'lichess',
  ratings: [1400, 1600, 1800],
  speeds: ['blitz', 'rapid', 'classical'],
  minShare: 0.05,
  maxPly: 20,
  engineDepth: 14,
  liveHints: true,
};

const KEY = 'ot-settings-v1';
let current: Settings = load();
const listeners = new Set<() => void>();

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return DEFAULTS;
  }
}

export function getSettings() {
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
