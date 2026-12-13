import { START_FEN } from '@/chess';

/**
 * A pocket opening book: a few dozen main lines, written out by hand in UCI.
 * Without it the engine plays the same first moves every game; with it, the first few moves vary
 * the way they do between people, and the engine starts thinking in a normal position.
 */
const LINES = [
  // Italian and Two Knights
  'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6',
  'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8e7 e1g1 e8g8',
  // Ruy Lopez
  'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6',
  'e2e4 e7e5 g1f3 b8c6 f1b5 g8f6 e1g1 f6e4 d2d4 e4d6',
  // Scotch
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6',
  // Petrov
  'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5',
  // Sicilian
  'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6',
  'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5',
  'e2e4 c7c5 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7 d2d3 d7d6',
  // French and Caro-Kann
  'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7 e4e5 f6d7',
  'e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6',
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6',
  'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 c6c5',
  // Scandinavian
  'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3 c8f5',
  // Queen's Gambit
  'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8',
  'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5',
  'd2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5',
  // Indian defences
  'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5',
  'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8',
  'd2d4 g8f6 c2c4 e7e6 g1f3 b7b6 g2g3 c8b7 f1g2 f8e7',
  // London
  'd2d4 d7d5 c1f4 g8f6 e2e3 c7c5 c2c3 b8c6 b1d2 e7e6',
  // English and Réti
  'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5',
  'c2c4 c7c5 g1f3 g8f6 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7',
  'g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7 d2d3 e8g8',
].map((line) => line.split(' '));

/**
 * Book moves after `played`, from the standard start only. Each continuation appears once,
 * however many lines share it, so every branch is equally likely.
 */
export function bookMoves(startFen: string, played: string[]): string[] {
  if (startFen !== START_FEN) return [];
  const next = new Set<string>();
  for (const line of LINES) {
    if (line.length > played.length && played.every((uci, i) => line[i] === uci)) next.add(line[played.length]);
  }
  return [...next];
}

/**
 * How far into the book each level reads: a beginner knows the first couple of moves and then
 * plays by feel, a strong player follows theory to its end.
 */
const BOOK_PLIES: Record<number, number> = { 1: 2, 2: 4, 3: 6, 4: 8 };

export function bookMoveFor(level: number, startFen: string, played: string[], random = Math.random): string | null {
  if (played.length >= (BOOK_PLIES[level] ?? Infinity)) return null;
  const moves = bookMoves(startFen, played);
  return moves.length ? moves[Math.floor(random() * moves.length)] : null;
}
