import { memo } from 'react';
import { defaultPieces } from 'react-chessboard';
import type { Color } from '../lib/chess';

/** Small static board used as an opening's thumbnail. */
export const MiniBoard = memo(function MiniBoard({ fen, orientation }: { fen: string; orientation: Color }) {
  const cells: (string | null)[] = [];
  for (const ch of fen.split(' ')[0].replace(/\//g, '')) {
    if (ch >= '1' && ch <= '8') for (let i = 0; i < Number(ch); i++) cells.push(null);
    else cells.push((ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase());
  }
  if (orientation === 'black') cells.reverse();
  return (
    <div className="miniboard" aria-hidden="true">
      {cells.map((piece, i) => (
        <div key={i} className={(Math.floor(i / 8) + i) % 2 ? 'sq dark' : 'sq'}>
          {piece ? defaultPieces[piece]() : null}
        </div>
      ))}
    </div>
  );
});
