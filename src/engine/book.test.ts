import { describe, expect, it } from 'vitest';
import { fromUci, Position, START_FEN } from '@/chess';
import { bookMoveFor, bookMoves } from './book';

describe('opening book', () => {
  it('offers several first moves and follows a line', () => {
    expect(bookMoves(START_FEN, []).sort()).toEqual(['c2c4', 'd2d4', 'e2e4', 'g1f3']);
    expect(bookMoves(START_FEN, ['e2e4', 'e7e5', 'g1f3'])).toEqual(['b8c6', 'g8f6']);
  });

  it('is silent off the book and in positions from the editor', () => {
    expect(bookMoves(START_FEN, ['a2a3'])).toEqual([]);
    expect(bookMoves('4k3/8/8/8/8/8/8/4K3 w - - 0 1', [])).toEqual([]);
  });

  it('holds only legal moves', () => {
    // walk every branch: a typo in a line would make the engine play an illegal move
    const walk = (played: string[]) => {
      for (const uci of bookMoves(START_FEN, played)) {
        const pos = Position.fromFen(START_FEN);
        for (const u of played) pos.make(fromUci(pos, u)!);
        expect(fromUci(pos, uci), `${played.join(' ')} ${uci}`).not.toBeNull();
        walk([...played, uci]);
      }
    };
    walk([]);
  });

  it('lets weak levels leave theory early', () => {
    const played = ['e2e4', 'e7e5', 'g1f3'];
    expect(bookMoveFor(1, START_FEN, played)).toBeNull();
    expect(bookMoveFor(8, START_FEN, played, () => 0)).toBe('b8c6');
    expect(bookMoveFor(1, START_FEN, [], () => 0.99)).toBe('g1f3');
  });
});
