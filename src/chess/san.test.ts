import { describe, expect, it } from 'vitest';
import { Position } from './position';
import { fromSan, fromUci, toSan, toUci } from './san';

const sanOf = (fen: string) => {
  const pos = Position.fromFen(fen);
  const legal = pos.legalMoves();
  return legal.map((m) => toSan(pos, m, legal));
};

describe('SAN', () => {
  it('writes the opening moves', () => {
    const moves = sanOf('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(moves).toContain('e4');
    expect(moves).toContain('Nf3');
    expect(moves).toHaveLength(20);
  });

  it('adds the file or the rank only when two pieces can go to the same square', () => {
    const moves = sanOf('k7/8/8/8/8/8/8/R4RK1 w - - 0 1');
    expect(moves).toContain('Rad1');
    expect(moves).toContain('Rfd1');
    expect(moves).toContain('Ra7');
    const rooksOnFile = sanOf('4k3/R7/8/8/8/8/8/R3K3 w - - 0 1');
    expect(rooksOnFile).toContain('R1a4');
    expect(rooksOnFile).toContain('R7a4');
    const threeQueens = sanOf('7k/8/8/8/Q1Q5/8/Q7/4K3 w - - 0 1');
    expect(threeQueens).toContain('Qa4b3');
  });

  it('writes castling, promotion with capture, check and mate', () => {
    expect(sanOf('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')).toEqual(expect.arrayContaining(['O-O', 'O-O-O']));
    expect(sanOf('1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1')).toEqual(expect.arrayContaining(['axb8=Q+', 'a8=N']));
    expect(sanOf('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')).toContain('Ra8#');
  });

  it('reads what people type', () => {
    const pos = Position.fromFen('1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    expect(toUci(fromSan(pos, 'axb8=Q+')!)).toBe('a7b8q');
    expect(toUci(fromSan(pos, 'axb8Q')!)).toBe('a7b8q');
    expect(toUci(fromSan(pos, 'a7b8n')!)).toBe('a7b8n');
    expect(toUci(fromSan(Position.start(), 'Ng1-f3')!)).toBe('g1f3');
    expect(toUci(fromSan(Position.fromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), '0-0-0')!)).toBe('e1c1');
    expect(fromSan(Position.start(), 'e5')).toBeNull();
    expect(fromUci(Position.start(), 'e2e5')).toBeNull();
  });
});
