import type { Move, Position } from '@/chess';
import type { Iteration, Searcher } from './search';

export interface Level {
  level: number;
  title: string;
  /** How deep it looks. */
  depth: number;
  /** For strong levels: thinking time per move. */
  timeMs?: number;
  /** Weak levels choose among moves within this many centipawns of the best one... */
  margin?: number;
  /** ...and sometimes ignore the scores altogether, as a beginner does. */
  blunder?: number;
}

export const LEVELS: readonly Level[] = [
  { level: 1, title: 'Первый разряд в кружке', depth: 1, margin: 250, blunder: 0.3 },
  { level: 2, title: 'Любитель', depth: 2, margin: 150, blunder: 0.15 },
  { level: 3, title: 'Уверенный любитель', depth: 2, margin: 70, blunder: 0.05 },
  { level: 4, title: 'Клубный игрок', depth: 3, margin: 35 },
  { level: 5, title: 'Разрядник', depth: 4, timeMs: 600 },
  { level: 6, title: 'Кандидат в мастера', depth: 8, timeMs: 1200 },
  { level: 7, title: 'Мастер', depth: 32, timeMs: 2500 },
  { level: 8, title: 'Без поблажек', depth: 64, timeMs: 5000 },
];

export const levelOf = (n: number): Level => LEVELS.find((l) => l.level === n) ?? LEVELS[3];

export interface Choice {
  move: Move;
  score: number;
  iteration?: Iteration;
}

/**
 * The move the computer plays. Strong levels play the search's best move. Weak ones score every move,
 * then pick at random among the near-best, so they lose material the way people do, not by moving at random.
 */
export function chooseMove(searcher: Searcher, pos: Position, level: Level, random = Math.random): Choice {
  if (level.margin === undefined) {
    const iteration = searcher.search(pos, { depth: level.depth, timeMs: level.timeMs });
    return { move: iteration.best, score: iteration.score, iteration };
  }
  const scored = searcher.scoreRootMoves(pos, level.depth).sort((a, b) => b.score - a.score);
  const pool =
    level.blunder && random() < level.blunder
      ? scored.slice(0, Math.max(1, Math.ceil(scored.length / 2)))
      : scored.filter((s) => s.score >= scored[0].score - level.margin!);
  // Better moves are likelier: weight falls linearly down the list.
  const weights = pool.map((_, i) => pool.length - i);
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}
