import { Chess } from 'chess.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export type Color = 'white' | 'black';

export interface Ply {
  san: string;
  uci: string;
  fen: string; // position after the move
}

/** Position key without move counters, so transpositions share entries. */
export const posKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

export const fenOf = (plies: Ply[]) => (plies.length ? plies[plies.length - 1].fen : START_FEN);

export const turnColor = (fen: string): Color => (fen.split(' ')[1] === 'w' ? 'white' : 'black');

function toPly(chess: Chess, move: { san: string; from: string; to: string; promotion?: string }): Ply {
  return { san: move.san, uci: move.from + move.to + (move.promotion ?? ''), fen: chess.fen() };
}

export function tryMove(fen: string, from: string, to: string): Ply | null {
  const chess = new Chess(fen);
  try {
    return toPly(chess, chess.move({ from, to, promotion: 'q' }));
  } catch {
    return null;
  }
}

export function playSan(fen: string, san: string): Ply | null {
  const chess = new Chess(fen);
  try {
    return toPly(chess, chess.move(san));
  } catch {
    return null;
  }
}

export function uciToSan(fen: string, uci: string): string | null {
  const chess = new Chess(fen);
  try {
    return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }).san;
  } catch {
    return null;
  }
}

/** SAN -> [from, to] for drawing arrows. */
export function sanSquares(fen: string, san: string): [string, string] | null {
  const chess = new Chess(fen);
  try {
    const m = chess.move(san);
    return [m.from, m.to];
  } catch {
    return null;
  }
}

const PIECE_PL: Record<string, string> = { N: 'skoczek', B: 'goniec', R: 'wieża', Q: 'hetman', K: 'król' };

/** Human description of a move, e.g. "skoczek na f3" or "krótka roszada". */
export function describeMove(ply: Ply): string {
  if (ply.san.startsWith('O-O-O')) return 'długa roszada';
  if (ply.san.startsWith('O-O')) return 'krótka roszada';
  const piece = PIECE_PL[ply.san[0]] ?? 'pion';
  return `${piece} na ${ply.uci.slice(2, 4)}`;
}

export function legalTargets(fen: string, from: string): string[] {
  const chess = new Chess(fen);
  try {
    return chess.moves({ square: from as never, verbose: true }).map((m) => m.to);
  } catch {
    return [];
  }
}

export function moveNumberLabel(index: number): string {
  return index % 2 === 0 ? `${index / 2 + 1}.` : '';
}
