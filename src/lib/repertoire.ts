// Repertoire = for each of your colours, a map from position to the move(s) you play there,
// with simple spaced-repetition data (Leitner boxes) per position.
import { useSyncExternalStore } from 'react';
import { START_FEN, posKey, turnColor, type Color, type Ply } from './chess';

export interface Entry {
  moves: string[]; // SAN; first is the main move
  box: number;
  due: number; // epoch ms
  ok: number;
  fail: number;
  /** Id of the opening this position was first added in (absent for older or free-play entries). */
  op?: string;
}

export type Repertoire = Record<Color, Record<string, Entry>>;

const KEY = 'ot-repertoire-v1';
const DAY = 86_400_000;
const INTERVALS = [0, 1, 3, 7, 16, 35, 80];

let rep: Repertoire = load();
let version = 0;
const listeners = new Set<() => void>();

function load(): Repertoire {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (r?.white && r?.black) return r;
  } catch {
    /* ignore */
  }
  return { white: {}, black: {} };
}

function emit() {
  version++;
  try {
    localStorage.setItem(KEY, JSON.stringify(rep));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

/** Re-renders the caller whenever the repertoire changes. */
export function useRepertoire(): Repertoire {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
  );
  return rep;
}

export const getEntry = (color: Color, key: string): Entry | undefined => rep[color][key];

export function addMove(color: Color, key: string, san: string, asMain = false, op?: string) {
  const e = rep[color][key] ?? { moves: [], box: 0, due: Date.now(), ok: 0, fail: 0 };
  const rest = e.moves.filter((m) => m !== san);
  const next: Entry = { ...e, moves: asMain ? [san, ...rest] : [...rest, san] };
  const tag = e.op ?? op;
  if (tag) next.op = tag;
  rep[color][key] = next;
  emit();
}

/** Adds the player's own moves from an opening's start line, leaving existing moves untouched. */
export function seedLine(color: Color, line: Ply[], op: string) {
  let fen = START_FEN;
  let changed = false;
  for (const ply of line) {
    if (turnColor(fen) === color) {
      const key = posKey(fen);
      const e = rep[color][key];
      if (!e) {
        rep[color][key] = { moves: [ply.san], box: 0, due: Date.now(), ok: 0, fail: 0, op };
        changed = true;
      } else if (!e.moves.includes(ply.san)) {
        rep[color][key] = { ...e, moves: [...e.moves, ply.san], op: e.op ?? op };
        changed = true;
      }
    }
    fen = ply.fen;
  }
  if (changed) emit();
}

export function removeMove(color: Color, key: string, san: string) {
  const e = rep[color][key];
  if (!e) return;
  const moves = e.moves.filter((m) => m !== san);
  if (moves.length) rep[color][key] = { ...e, moves };
  else delete rep[color][key];
  emit();
}

export function recordResult(color: Color, key: string, ok: boolean) {
  const e = rep[color][key];
  if (!e) return;
  const box = ok ? Math.min(e.box + 1, INTERVALS.length - 1) : 0;
  rep[color][key] = {
    ...e,
    box,
    due: Date.now() + INTERVALS[box] * DAY,
    ok: e.ok + (ok ? 1 : 0),
    fail: e.fail + (ok ? 0 : 1),
  };
  emit();
}

export const isDue = (e: Entry | undefined) => !!e && e.due <= Date.now();

export function repStats(color: Color) {
  const entries = Object.values(rep[color]);
  return { total: entries.length, due: entries.filter(isDue).length };
}

/** Positions at or above this Leitner box count as learned. */
const LEARNED_BOX = 3;

/** Stats for one opening; `null` means positions not tied to any opening. */
export function openingStats(color: Color, op: string | null) {
  let total = 0;
  let due = 0;
  let learned = 0;
  for (const e of Object.values(rep[color])) {
    if ((e.op ?? null) !== op) continue;
    total++;
    if (isDue(e)) due++;
    if (e.box >= LEARNED_BOX) learned++;
  }
  return { total, due, learned };
}

export const exportJson = () => JSON.stringify(rep);

export function importJson(text: string) {
  const r = JSON.parse(text);
  if (!r?.white || !r?.black) throw new Error('Niepoprawny plik repertuaru');
  rep = r;
  emit();
}

export function clearColor(color: Color) {
  rep[color] = {};
  emit();
}
