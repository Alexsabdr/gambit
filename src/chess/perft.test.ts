import { describe, expect, it } from 'vitest';
import { Position } from './position';

/**
 * Perft counts the leaves of the move tree to a fixed depth. The reference numbers are the community's
 * standard ones (chessprogramming.org/Perft_Results); the positions are chosen to hit castling through
 * check, en passant discovering check, promotions with capture and pinned pieces.
 */
function perft(pos: Position, depth: number): number {
  const moves = pos.legalMoves();
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (const move of moves) {
    pos.make(move);
    nodes += perft(pos, depth - 1);
    pos.unmake();
  }
  return nodes;
}

const CASES: [string, string, number[]][] = [
  ['start', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902, 197281]],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['rook endgame', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['bugs found by others', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ['middlegame', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]],
];

describe('perft', () => {
  for (const [name, fen, counts] of CASES) {
    it(`${name}: ${counts.join(', ')}`, () => {
      const pos = Position.fromFen(fen);
      const hash = [pos.hashLo, pos.hashHi];
      counts.forEach((expected, i) => expect(perft(pos, i + 1)).toBe(expected));
      // make/unmake leaves no trace: same FEN and same hash after hundreds of thousands of moves
      expect(pos.toFen()).toBe(fen);
      expect([pos.hashLo, pos.hashHi]).toEqual(hash);
    });
  }
});
