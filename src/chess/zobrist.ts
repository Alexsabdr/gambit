import { index64, type Square } from './board';

/**
 * Zobrist keys: a position hashes to the XOR of a random number per (piece, square), castling rights,
 * en-passant file and side to move, and each move updates it with a few XORs.
 * JavaScript has no fast 64-bit integers, so a key is two 32-bit halves; a collision needs both to match.
 */

/** mulberry32: a fixed seed gives the same keys in the page, the worker and the tests. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

const next = random(0x6a5d39e1);
const table = (size: number) => {
  const lo = new Uint32Array(size);
  const hi = new Uint32Array(size);
  for (let i = 0; i < size; i++) {
    lo[i] = next();
    hi[i] = next();
  }
  return { lo, hi };
};

/** Pieces are 1..6 and 9..14; 16 slots per square keep the index a plain shift. */
const pieces = table(16 * 64);
const castling = table(16);
const epFile = table(8);
const side = table(1);

export const pieceKey = (piece: number, sq: Square) => (piece << 6) | index64(sq);
export const PIECE_LO = pieces.lo;
export const PIECE_HI = pieces.hi;
export const CASTLING_LO = castling.lo;
export const CASTLING_HI = castling.hi;
export const EP_LO = epFile.lo;
export const EP_HI = epFile.hi;
export const SIDE_LO = side.lo[0];
export const SIDE_HI = side.hi[0];
