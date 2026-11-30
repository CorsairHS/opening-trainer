// The openings the player has chosen to play ("my openings"), persisted in localStorage.
import { useSyncExternalStore } from 'react';
import type { Color } from './chess';
import { openingById, openingLine, pickWeighted, type Opening } from './openings';
import { openingStats, seedLine } from './repertoire';

const KEY = 'ot-openings-v1';
let ids: string[] = load();
const listeners = new Set<() => void>();

function load(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((id) => typeof id === 'string' && openingById(id)) : [];
  } catch {
    return [];
  }
}

function save(next: string[]) {
  ids = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

/** Re-renders the caller whenever the chosen openings change. */
export function useMyOpenings(): string[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ids,
  );
}

export const isActive = (id: string) => ids.includes(id);

export function activeOpenings(color: Color): Opening[] {
  return ids.map((id) => openingById(id)).filter((o): o is Opening => !!o && o.color === color);
}

/** Adds an opening to "my openings" and puts the player's moves from its start line into the repertoire. */
export function activate(id: string) {
  const o = openingById(id);
  if (!o || ids.includes(id)) return;
  seedLine(o.color, openingLine(o), o.id);
  save([...ids, id]);
}

/** Removes an opening from "my openings". Repertoire moves and progress are kept. */
export function deactivate(id: string) {
  if (ids.includes(id)) save(ids.filter((x) => x !== id));
}

/** Random active opening for a training line; openings with positions due for review come up more often. */
export function pickTrainingOpening(color: Color, r = Math.random()): Opening | undefined {
  const list = activeOpenings(color);
  return pickWeighted(
    list,
    list.map((o) => 1 + 2 * openingStats(color, o.id).due),
    r,
  );
}
