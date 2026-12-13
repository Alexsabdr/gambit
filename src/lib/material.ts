import { BISHOP, colorOf, KNIGHT, PAWN, Position, QUEEN, ROOK, SQUARES, typeOf, WHITE, type Color } from '@/chess';

const VALUE: Record<number, number> = { [PAWN]: 1, [KNIGHT]: 3, [BISHOP]: 3, [ROOK]: 5, [QUEEN]: 9 };
const ORDER = [QUEEN, ROOK, BISHOP, KNIGHT, PAWN];

function count(fen: string): Record<Color, Record<number, number>> {
  const pos = Position.fromFen(fen);
  const result = { [WHITE]: {}, 8: {} } as Record<Color, Record<number, number>>;
  for (const sq of SQUARES) {
    const piece = pos.board[sq];
    if (!piece) continue;
    const side = result[colorOf(piece)];
    side[typeOf(piece)] = (side[typeOf(piece)] ?? 0) + 1;
  }
  return result;
}

export interface Captured {
  /** Piece types this side has taken from the opponent, most valuable first. */
  pieces: number[];
  /** Material lead in pawns, shown only on the side that is ahead. */
  lead: number;
}

/**
 * What each side has captured, measured against the starting position of this game rather than the
 * standard one, so games from the editor count correctly. Promotions show up as a negative pawn and an
 * extra queen, which is close enough for a glance.
 */
export function captured(startFen: string, fen: string): Record<Color, Captured> {
  const start = count(startFen);
  const now = count(fen);
  const taken = (by: Color): number[] => {
    const victim = (by ^ 8) as Color;
    return ORDER.flatMap((type) =>
      Array<number>(Math.max(0, (start[victim][type] ?? 0) - (now[victim][type] ?? 0))).fill(type),
    );
  };
  const material = (c: Color) => ORDER.reduce((sum, t) => sum + (now[c][t] ?? 0) * VALUE[t], 0);
  const diff = material(WHITE) - material(8 as Color);
  return {
    [WHITE]: { pieces: taken(WHITE), lead: Math.max(0, diff) },
    8: { pieces: taken(8 as Color), lead: Math.max(0, -diff) },
  } as Record<Color, Captured>;
}
