import { PAWN, pieceToChar, Position, typeOf, WHITE, type Color } from '@/chess';

/** A position being set up by hand: cells can hold anything, it is checked only when used. */
export interface Draft {
  /** 64 cells, a1 = 0, h8 = 63; 0 for empty. */
  cells: number[];
  turn: Color;
  castling: string;
}

export function draftFrom(fen: string): Draft {
  const pos = Position.fromFen(fen);
  const cells = Array.from({ length: 64 }, (_, i) => pos.board[(i >> 3) * 16 + (i & 7)]);
  return { cells, turn: pos.turn, castling: fen.split(' ')[2].replace('-', '') };
}

export function toFen({ cells, turn, castling }: Draft): string {
  const rows: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let row = '';
    let gap = 0;
    for (let file = 0; file < 8; file++) {
      const piece = cells[rank * 8 + file];
      if (!piece) gap++;
      else {
        row += (gap || '') + pieceToChar(piece);
        gap = 0;
      }
    }
    rows.push(row + (gap || ''));
  }
  return `${rows.join('/')} ${turn === WHITE ? 'w' : 'b'} ${castling || '-'} - 0 1`;
}

/** Checks the editor makes on top of the FEN parser: pawns cannot stand on the first or last rank. */
export function validate(draft: Draft): { fen: string; error: string | null } {
  const pawnOnEdge = draft.cells.some((p, i) => p && typeOf(p) === PAWN && (i < 8 || i >= 56));
  try {
    // the parser drops castling rights the pieces cannot back, so the FEN shown is the honest one
    const fen = Position.fromFen(toFen(draft)).toFen();
    return { fen, error: pawnOnEdge ? 'Пешка не может стоять на первой или последней горизонтали' : null };
  } catch (e) {
    return { fen: toFen(draft), error: (e as Error).message };
  }
}

/** The same position with colours swapped and the board turned over: white's problem becomes black's. */
export function mirror(draft: Draft): Draft {
  const cells = draft.cells.map((_, i) => {
    const piece = draft.cells[(7 - (i >> 3)) * 8 + (i & 7)];
    return piece ? piece ^ 8 : 0;
  });
  const castling = draft.castling
    .split('')
    .map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))
    .sort((a, b) => 'KQkq'.indexOf(a) - 'KQkq'.indexOf(b))
    .join('');
  return { cells, turn: (draft.turn ^ 8) as Color, castling };
}
