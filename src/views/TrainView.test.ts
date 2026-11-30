import { describe, expect, it } from 'vitest';
import { START_FEN, describeMove, playSan, type Ply } from '../lib/chess';
import { bookMoveAt } from './TrainView';

function line(...sans: string[]): Ply[] {
  const out: Ply[] = [];
  let fen = START_FEN;
  for (const san of sans) {
    const p = playSan(fen, san)!;
    out.push(p);
    fen = p.fen;
  }
  return out;
}

describe('bookMoveAt', () => {
  const italian = line('e4', 'e5', 'Nf3', 'Nc6', 'Bc4');

  it('starts the guide from the very first move', () => {
    expect(bookMoveAt(italian, [])?.san).toBe('e4');
  });

  it('gives the next line move while the game follows the line', () => {
    expect(bookMoveAt(italian, line('e4', 'e5'))?.san).toBe('Nf3');
  });

  it('stops guiding after a deviation or at the end of the line', () => {
    expect(bookMoveAt(italian, line('e4', 'c5'))).toBeNull();
    expect(bookMoveAt(italian, italian)).toBeNull();
  });
});

describe('describeMove', () => {
  it('names the piece and target square', () => {
    const [, , nf3] = line('e4', 'e5', 'Nf3');
    expect(describeMove(nf3)).toBe('skoczek na f3');
    expect(describeMove(line('e4')[0])).toBe('pion na e4');
  });

  it('names castling', () => {
    const l = line('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O');
    expect(describeMove(l[6])).toBe('krótka roszada');
  });
});
