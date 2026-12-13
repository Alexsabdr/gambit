import { fileOf, rankOf, square, WHITE, type Color, type Square } from '@/chess';

/** Screen cell of a square: column and row from the top-left as the player sees the board. */
export function cellOf(sq: Square, orientation: Color): { col: number; row: number } {
  return orientation === WHITE ? { col: fileOf(sq), row: 7 - rankOf(sq) } : { col: 7 - fileOf(sq), row: rankOf(sq) };
}

export function squareAtCell(col: number, row: number, orientation: Color): Square {
  return orientation === WHITE ? square(col, 7 - row) : square(7 - col, row);
}

/** The square under a point of the board element, or null outside it. */
export function squareAtPoint(x: number, y: number, rect: DOMRect, orientation: Color): Square | null {
  const col = Math.floor(((x - rect.left) / rect.width) * 8);
  const row = Math.floor(((y - rect.top) / rect.height) * 8);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return squareAtCell(col, row, orientation);
}
