import { describe, expect, it } from 'vitest';
import { WHITE } from './board';
import { FenError, Position, START_FEN } from './position';
import { fromSan } from './san';

const play = (pos: Position, ...sans: string[]) => {
  for (const san of sans) {
    const move = fromSan(pos, san);
    if (!move) throw new Error(`illegal ${san} in ${pos.toFen()}`);
    pos.make(move);
  }
  return pos;
};

describe('FEN', () => {
  it('reads and writes the same text', () => {
    for (const fen of [
      START_FEN,
      'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
      'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2',
    ]) {
      expect(Position.fromFen(fen).toFen()).toBe(fen);
    }
  });

  it('drops castling rights the pieces do not support', () => {
    expect(Position.fromFen('4k3/8/8/8/8/8/8/4K3 w KQkq - 0 1').toFen()).toBe('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  });

  it.each([
    ['8/8/8/8/8/8/8/8 w - - 0 1', 'по королю'],
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNX w KQkq - 0 1', 'Неизвестная фигура'],
    ['rnbqkbnr/ppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'не восемь полей'],
    ['rnbqkbnr/ppppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'длиннее восьми'],
    ['4k3/8/8/8/8/8/8/P3K3 w - - 0 1', 'Пешка'],
    ['4k3/4Q3/8/8/8/8/8/4K3 w - - 0 1', 'под шахом'],
  ])('rejects %s', (fen, message) => {
    expect(() => Position.fromFen(fen)).toThrow(FenError);
    expect(() => Position.fromFen(fen)).toThrow(message);
  });
});

describe('hash', () => {
  it('updated move by move equals the hash computed from scratch', () => {
    const pos = Position.start();
    let seed = 7;
    for (let ply = 0; ply < 300 && !pos.outcome(); ply++) {
      const moves = pos.legalMoves();
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      pos.make(moves[seed % moves.length]);
      const fresh = Position.fromFen(pos.toFen());
      expect([pos.hashLo, pos.hashHi]).toEqual([fresh.hashLo, fresh.hashHi]);
    }
  });

  it('ignores an en-passant square nobody can use', () => {
    const after = play(Position.start(), 'e4');
    expect(after.toFen()).toContain(' e3 ');
    const same = Position.fromFen(after.toFen().replace(' e3 ', ' - '));
    expect(after.hashLo).toBe(same.hashLo);
  });
});

describe('end of the game', () => {
  it('finds the fool’s mate', () => {
    const pos = play(Position.start(), 'f3', 'e5', 'g4', 'Qh4#');
    expect(pos.outcome()).toEqual({ kind: 'checkmate', winner: 8 });
  });

  it('finds stalemate', () => {
    expect(Position.fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').outcome()).toEqual({ kind: 'stalemate' });
  });

  it('draws on the third repetition', () => {
    const pos = play(Position.start(), 'Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1');
    expect(pos.outcome()).toBeNull();
    play(pos, 'Ng8');
    expect(pos.repetitions()).toBe(3);
    expect(pos.outcome()).toEqual({ kind: 'repetition' });
  });

  it('draws after fifty moves without a pawn move or capture', () => {
    expect(Position.fromFen('4k3/8/8/8/8/8/R7/4K3 w - - 100 80').outcome()).toEqual({ kind: 'fifty-moves' });
  });

  it.each([
    ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', true],
    ['4k3/8/8/8/8/8/8/2N1K3 w - - 0 1', true],
    ['4k3/8/8/8/8/8/8/2B1KB2 w - - 0 1', false],
    ['2b1k3/8/8/8/8/8/8/4KB2 w - - 0 1', true],
    ['3bk3/8/8/8/8/8/8/4KB2 w - - 0 1', false],
    ['4k3/8/8/8/8/8/8/1NN1K3 w - - 0 1', false],
    ['4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', false],
  ])('insufficient material in %s: %s', (fen, expected) => {
    expect(Position.fromFen(fen).insufficientMaterial()).toBe(expected);
  });

  it('keeps the side to move after make and unmake', () => {
    const pos = Position.start();
    pos.make(pos.legalMoves()[0]);
    pos.unmake();
    expect(pos.turn).toBe(WHITE);
    expect(pos.toFen()).toBe(START_FEN);
  });
});
