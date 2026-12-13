import { describe, expect, it } from 'vitest';
import { BLACK, makePiece, PAWN, QUEEN, START_FEN, WHITE } from '@/chess';
import { draftFrom, mirror, toFen, validate } from './draft';

describe('position draft', () => {
  it('round-trips a FEN', () => {
    expect(toFen(draftFrom(START_FEN))).toBe(START_FEN);
  });

  it('drops castling rights the pieces cannot back', () => {
    const draft = draftFrom('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
    const { fen, error } = validate({ ...draft, castling: 'KQkq' });
    expect(error).toBeNull();
    expect(fen.split(' ')[2]).toBe('-');
  });

  it('explains what is wrong with an impossible position', () => {
    const draft = draftFrom('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
    const pawnOnEighth = [...draft.cells];
    pawnOnEighth[56] = makePiece(WHITE, PAWN); // a8
    expect(validate({ ...draft, cells: pawnOnEighth }).error).toMatch(/Пешка/);

    const noKing = draft.cells.map((p) => (p === makePiece(BLACK, 6) ? 0 : p));
    expect(validate({ ...draft, cells: noKing }).error).toBeTruthy();

    // the side not to move stands in check
    const check = [...draft.cells];
    check[12] = makePiece(WHITE, QUEEN); // e2, on the black king's file, with white to move
    expect(validate({ ...draft, cells: check }).error).toBeTruthy();
  });

  it('mirrors a position for the other side', () => {
    const fen = 'r3k3/8/8/8/8/8/4P3/4K3 w q - 0 1';
    expect(toFen(mirror(draftFrom(fen)))).toBe('4k3/4p3/8/8/8/8/8/R3K3 b Q - 0 1');
    expect(toFen(mirror(mirror(draftFrom(fen))))).toBe(fen);
  });
});
