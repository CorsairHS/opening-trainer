import { describe, expect, it } from 'vitest';
import { GROUPS, OPENINGS, openingById, openingLine, pickWeighted, searchOpenings } from './openings';

describe('opening catalog', () => {
  it('has unique ids', () => {
    const ids = OPENINGS.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('offers a real choice for both colours', () => {
    expect(OPENINGS.filter((o) => o.color === 'white').length).toBeGreaterThanOrEqual(15);
    expect(OPENINGS.filter((o) => o.color === 'black').length).toBeGreaterThanOrEqual(15);
  });

  it.each(OPENINGS.map((o) => [o.id, o] as const))('%s has a legal start line', (_id, o) => {
    const line = openingLine(o);
    expect(line.length).toBe(o.moves.split(' ').length);
    expect(line.length).toBeGreaterThan(0);
  });

  it('puts every opening in a group of its own colour', () => {
    for (const o of OPENINGS) {
      const g = GROUPS.find((x) => x.id === o.group);
      expect(g, o.id).toBeDefined();
      expect(g!.color, o.id).toBe(o.color);
    }
  });

  it('has complete metadata', () => {
    for (const o of OPENINGS) {
      expect(o.name.length, o.id).toBeGreaterThan(2);
      expect(o.eco, o.id).toMatch(/^[A-E]\d\d$/);
      expect(o.blurb.length, o.id).toBeGreaterThan(10);
    }
  });

  it('finds openings by id', () => {
    expect(openingById('italian')?.color).toBe('white');
    expect(openingById('nope')).toBeUndefined();
  });
});

describe('searchOpenings', () => {
  it('returns everything of a colour for an empty query', () => {
    expect(searchOpenings('white', '  ')).toEqual(OPENINGS.filter((o) => o.color === 'white'));
  });
  it('matches name without diacritics, ECO and moves', () => {
    expect(searchOpenings('white', 'wloska').map((o) => o.id)).toContain('italian');
    expect(searchOpenings('black', 'b90').map((o) => o.id)).toEqual(['najdorf']);
    expect(searchOpenings('black', 'e4 c6').map((o) => o.id)).toContain('caro-kann');
    expect(searchOpenings('black', 'wloska')).toEqual([]);
  });
});

describe('pickWeighted', () => {
  it('returns undefined for no items', () => {
    expect(pickWeighted([], [], 0.5)).toBeUndefined();
  });
  it('picks proportionally to weight', () => {
    const items = ['a', 'b', 'c'];
    const w = [1, 2, 1];
    expect(pickWeighted(items, w, 0)).toBe('a');
    expect(pickWeighted(items, w, 0.24)).toBe('a');
    expect(pickWeighted(items, w, 0.26)).toBe('b');
    expect(pickWeighted(items, w, 0.74)).toBe('b');
    expect(pickWeighted(items, w, 0.76)).toBe('c');
    expect(pickWeighted(items, w, 0.9999)).toBe('c');
  });
  it('falls back to the first item when all weights are zero', () => {
    expect(pickWeighted(['a', 'b'], [0, 0], 0.7)).toBe('a');
  });
});
