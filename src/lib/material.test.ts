import { describe, expect, it } from 'vitest';
import { BLACK, KNIGHT, PAWN, START_FEN, WHITE } from '@/chess';
import { captured } from './material';

describe('captured', () => {
  it('lists taken pieces and the material lead', () => {
    // white has taken a knight and a pawn, black a pawn
    const c = captured(START_FEN, 'r1bqkbnr/pppp1ppp/8/8/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1');
    expect(c[WHITE]).toEqual({ pieces: [KNIGHT, PAWN], lead: 3 });
    expect(c[BLACK]).toEqual({ pieces: [PAWN], lead: 0 });
  });

  it('counts from the game’s own start', () => {
    const start = '4k3/8/8/8/8/8/8/R3K3 w - - 0 1';
    expect(captured(start, start)[BLACK]).toEqual({ pieces: [], lead: 0 });
    expect(captured(start, start)[WHITE].lead).toBe(5);
  });
});
