import { describe, expect, it } from 'vitest';
import { fromSan, Position, toSan, toUci } from '@/chess';
import { chooseMove, LEVELS } from './levels';
import { formatScore, MATE, Searcher } from './search';
import { evaluate } from './evaluate';

const best = (fen: string, depth = 4) => {
  const pos = Position.fromFen(fen);
  const result = new Searcher().search(pos, { depth });
  return { san: toSan(pos, result.best), result, pos };
};

describe('evaluation', () => {
  it('is zero-ish at the start and symmetric', () => {
    const start = evaluate(Position.start());
    expect(Math.abs(start)).toBeLessThan(30);
    const white = evaluate(Position.fromFen('4k3/8/8/8/8/8/8/3QK3 w - - 0 1'));
    const black = evaluate(Position.fromFen('3qk3/8/8/8/8/8/8/4K3 b - - 0 1'));
    expect(white).toBe(black);
    expect(white).toBeGreaterThan(800);
  });

  it('prefers a passed pawn closer to promotion', () => {
    const far = evaluate(Position.fromFen('4k3/8/8/8/8/P7/8/4K3 w - - 0 1'));
    const near = evaluate(Position.fromFen('4k3/8/P7/8/8/8/8/4K3 w - - 0 1'));
    expect(near).toBeGreaterThan(far);
  });
});

describe('search', () => {
  it('mates in one', () => {
    const { san, result } = best('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 3);
    expect(san).toBe('Ra8#');
    expect(result.score).toBe(MATE - 1);
  });

  it('finds a mate in two', () => {
    // Ra8+ is not mate yet (Kh7); the king has to come closer first: 1. Kg6 Kg8 2. Ra8# or 1. Kf7 Kh7 2. Rh1#
    const { result, san } = best('7k/8/5K2/8/8/8/8/R7 w - - 0 1', 5);
    expect(result.score).toBe(MATE - 3);
    expect(['Kg6', 'Kf7']).toContain(san);
  });

  it('takes a hanging queen and does not give its own', () => {
    expect(best('4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1').san).toBe('Rxd5');
    const { san } = best('4k3/8/8/4p3/3r4/8/3Q4/4K3 w - - 0 1');
    expect(san).not.toBe('Qxd4');
  });

  it('sees through an exchange in the quiescence search', () => {
    // Nxe5 wins a pawn but the knight is protected by nothing and attacked by the queen: it does not take
    const { san } = best('r1b1kbnr/pppp1ppp/2n5/4p2q/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1', 3);
    expect(san).not.toBe('Nxe5');
  });

  it('stops on time and still answers', () => {
    const pos = Position.fromFen('r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP3PPP/R2QKB1R w KQ - 0 9');
    const started = performance.now();
    const result = new Searcher().search(pos, { depth: 30, timeMs: 300 });
    expect(performance.now() - started).toBeLessThan(1500);
    expect(pos.legalMoves().some((m) => toUci(m) === toUci(result.best))).toBe(true);
  });

  it('reports a line of legal moves', () => {
    const pos = Position.start();
    const { pv } = new Searcher().search(pos, { depth: 4 });
    expect(pv.length).toBeGreaterThan(1);
    const replay = Position.start();
    for (const move of pv) {
      expect(fromSan(replay, toSan(replay, move))).not.toBeNull();
      replay.make(move);
    }
  });
});

describe('levels', () => {
  it('weak levels make legal, mostly sensible moves', () => {
    const pos = Position.fromFen('4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1');
    let takes = 0;
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 20; i++) {
      const { move } = chooseMove(new Searcher(), pos, LEVELS[1], random);
      if (toSan(pos, move) === 'Rxd5') takes++;
    }
    expect(takes).toBeGreaterThan(10);
  });
});

describe('score format', () => {
  it.each([
    [125, true, '+1.25'],
    [125, false, '−1.25'],
    [0, true, '0.00'],
    [MATE - 3, true, '#2'],
    [MATE - 1, false, '#−1'],
  ])('%i, white to move %s → %s', (score, white, text) => {
    expect(formatScore(score, white)).toBe(text);
  });
});
