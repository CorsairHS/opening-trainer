import { useMemo, useState } from 'react';
import { Chessboard, type Arrow } from 'react-chessboard';
import { legalTargets, type Color } from '../lib/chess';

interface Props {
  fen: string;
  orientation: Color;
  onMove: (from: string, to: string) => boolean;
  canMove: boolean;
  arrows?: Arrow[];
  lastMove?: string; // UCI
}

export function Board({ fen, orientation, onMove, canMove, arrows = [], lastMove }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const turn = fen.split(' ')[1]; // 'w' | 'b'

  const squareStyles = useMemo(() => {
    const s: Record<string, React.CSSProperties> = {};
    if (lastMove) {
      s[lastMove.slice(0, 2)] = { background: 'rgba(255, 214, 64, 0.35)' };
      s[lastMove.slice(2, 4)] = { background: 'rgba(255, 214, 64, 0.45)' };
    }
    if (selected) {
      s[selected] = { background: 'rgba(80, 160, 255, 0.5)' };
      for (const t of legalTargets(fen, selected)) {
        s[t] = {
          ...s[t],
          backgroundImage: 'radial-gradient(circle, rgba(20,20,20,0.35) 22%, transparent 24%)',
        };
      }
    }
    return s;
  }, [fen, selected, lastMove]);

  const ownPiece = (pieceType?: string) => !!pieceType && pieceType[0] === turn;

  return (
    <Chessboard
      options={{
        id: 'main-board',
        position: fen,
        boardOrientation: orientation,
        arrows,
        squareStyles,
        allowDrawingArrows: true,
        animationDurationInMs: 180,
        darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
        lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
        canDragPiece: ({ piece }) => canMove && ownPiece(piece.pieceType),
        onPieceDrop: ({ sourceSquare, targetSquare }) => {
          setSelected(null);
          if (!canMove || !targetSquare) return false;
          return onMove(sourceSquare, targetSquare);
        },
        onSquareClick: ({ piece, square }) => {
          if (!canMove) return setSelected(null);
          if (selected && selected !== square) {
            if (onMove(selected, square)) return setSelected(null);
          }
          setSelected(ownPiece(piece?.pieceType) && selected !== square ? square : null);
        },
      }}
    />
  );
}
