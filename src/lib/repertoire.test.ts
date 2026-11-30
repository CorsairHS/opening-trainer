import { beforeEach, describe, expect, it } from 'vitest';
import { START_FEN, posKey } from './chess';
import { openingById, openingLine } from './openings';
import { addMove, clearColor, getEntry, importJson, openingStats, recordResult, seedLine } from './repertoire';

const K = posKey(START_FEN);

beforeEach(() => {
  clearColor('white');
  clearColor('black');
});

describe('opening tags', () => {
  it('tags a new entry with the opening it was created in', () => {
    addMove('white', K, 'e4', true, 'italian');
    expect(getEntry('white', K)?.op).toBe('italian');
  });

  it('keeps the first tag when another opening adds a move', () => {
    addMove('white', K, 'e4', true, 'italian');
    addMove('white', K, 'd4', false, 'london');
    expect(getEntry('white', K)).toMatchObject({ moves: ['e4', 'd4'], op: 'italian' });
  });

  it('adopts an untagged entry', () => {
    addMove('white', K, 'e4', true);
    expect(getEntry('white', K)?.op).toBeUndefined();
    addMove('white', K, 'e4', true, 'italian');
    expect(getEntry('white', K)?.op).toBe('italian');
  });

  it('survives import of an old repertoire without tags', () => {
    importJson(JSON.stringify({ white: { [K]: { moves: ['e4'], box: 2, due: 0, ok: 2, fail: 0 } }, black: {} }));
    expect(openingStats('white', null)).toMatchObject({ total: 1, due: 1 });
  });
});

describe('openingStats', () => {
  it('counts positions, due and learned per opening', () => {
    addMove('white', 'k1', 'e4', true, 'italian');
    addMove('white', 'k2', 'Nf3', true, 'italian');
    addMove('white', 'k3', 'd4', true, 'london');
    addMove('white', 'k4', 'c4', true);
    for (let i = 0; i < 3; i++) recordResult('white', 'k1', true);
    expect(openingStats('white', 'italian')).toEqual({ total: 2, due: 1, learned: 1 });
    expect(openingStats('white', 'london')).toEqual({ total: 1, due: 1, learned: 0 });
    expect(openingStats('white', null)).toEqual({ total: 1, due: 1, learned: 0 });
    expect(openingStats('black', 'italian')).toEqual({ total: 0, due: 0, learned: 0 });
  });
});

describe('seedLine', () => {
  it("adds only the player's own moves from the start line", () => {
    const o = openingById('italian')!;
    seedLine('white', openingLine(o), o.id);
    expect(openingStats('white', 'italian').total).toBe(3); // e4, Nf3, Bc4
    expect(getEntry('white', K)?.moves).toEqual(['e4']);
  });

  it('seeds black moves for a black opening', () => {
    const o = openingById('caro-kann')!;
    seedLine('black', openingLine(o), o.id);
    expect(openingStats('black', 'caro-kann').total).toBe(1);
  });

  it('does not reorder or duplicate existing moves', () => {
    addMove('white', K, 'e4', true, 'italian');
    addMove('white', K, 'd4', false, 'italian');
    const o = openingById('italian')!;
    seedLine('white', openingLine(o), o.id);
    expect(getEntry('white', K)?.moves).toEqual(['e4', 'd4']);
  });
});
