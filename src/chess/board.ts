/**
 * The board is 0x88: 128 cells, of which the 64 with (index & 0x88) === 0 are real squares.
 * One AND tells whether a step left the board, which keeps move generation short and branch-light.
 * Square index = rank * 16 + file, a1 = 0, h8 = 0x77.
 */
export type Square = number;
export type Color = number;

export const WHITE = 0;
export const BLACK = 8;

export const EMPTY = 0;
export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

/** A piece is its colour bit OR its type: white knight = 2, black knight = 10. */
export const colorOf = (piece: number): Color => piece & 8;
export const typeOf = (piece: number): number => piece & 7;
export const opposite = (color: Color): Color => color ^ 8;
export const makePiece = (color: Color, type: number): number => color | type;

export const square = (file: number, rank: number): Square => rank * 16 + file;
export const fileOf = (sq: Square): number => sq & 7;
export const rankOf = (sq: Square): number => sq >> 4;
export const onBoard = (sq: Square): boolean => (sq & 0x88) === 0;
/** 0..63 in a1, b1 … h8 order, for tables indexed by square. */
export const index64 = (sq: Square): number => (sq >> 4) * 8 + (sq & 7);

const FILES = 'abcdefgh';

export function squareName(sq: Square): string {
  return FILES[fileOf(sq)] + (rankOf(sq) + 1);
}

export function parseSquare(name: string): Square | null {
  if (!/^[a-h][1-8]$/.test(name)) return null;
  return square(FILES.indexOf(name[0]), Number(name[1]) - 1);
}

/** a1, b1 … h8. */
export const SQUARES: readonly Square[] = Array.from({ length: 64 }, (_, i) => square(i % 8, i >> 3));

/** Light squares are those where file and rank have different parity: a1 is dark, h1 is light. */
export const isLightSquare = (sq: Square): boolean => (fileOf(sq) + rankOf(sq)) % 2 === 1;

const LETTERS = ' pnbrqk';

/** FEN letter: upper case for white. */
export function pieceToChar(piece: number): string {
  const letter = LETTERS[typeOf(piece)];
  return colorOf(piece) === WHITE ? letter.toUpperCase() : letter;
}

export function pieceFromChar(char: string): number | null {
  const type = LETTERS.indexOf(char.toLowerCase());
  if (type < 1) return null;
  return makePiece(char === char.toUpperCase() ? WHITE : BLACK, type);
}

export const TYPE_LETTER = ['', 'P', 'N', 'B', 'R', 'Q', 'K'] as const;
