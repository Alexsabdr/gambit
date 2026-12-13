import { WHITE, type Color } from '@/chess';
import { MATE } from '@/engine/search';

export type Verdict = '??' | '?' | '?!' | null;

/**
 * Chance to win from white's side for a score in centipawns. Mistakes are judged by how much of this chance
 * a move throws away, not by raw centipawns: going from +9 to +6 changes nothing, from +1 to −2 changes the game.
 */
export function winChance(score: number): number {
  if (Math.abs(score) > MATE - 1000) return score > 0 ? 1 : 0;
  return 1 / (1 + Math.exp(-score / 250));
}

const THRESHOLDS: [number, Verdict][] = [
  [0.22, '??'],
  [0.12, '?'],
  [0.06, '?!'],
];

/**
 * Verdicts for each move, given the evaluation of every position of the game from white's side:
 * `scores[0]` is the start, `scores[i]` the position after move i. The mover of move i is
 * `firstColor` for odd i and the other side for even i.
 */
export function judge(scores: number[], firstColor: Color): Verdict[] {
  const verdicts: Verdict[] = [];
  for (let i = 1; i < scores.length; i++) {
    const mover = (i % 2 === 1) === (firstColor === WHITE) ? WHITE : 8;
    const before = winChance(scores[i - 1]);
    const after = winChance(scores[i]);
    const lost = mover === WHITE ? before - after : after - before;
    verdicts.push(THRESHOLDS.find(([limit]) => lost >= limit)?.[1] ?? null);
  }
  return verdicts;
}

/** Totals per side, for the line under the graph. */
export function tally(verdicts: Verdict[], firstColor: Color) {
  const blank = () => ({ '??': 0, '?': 0, '?!': 0 });
  const sides = { white: blank(), black: blank() };
  verdicts.forEach((v, i) => {
    if (!v) return;
    const whiteMoved = (i % 2 === 0) === (firstColor === WHITE);
    sides[whiteMoved ? 'white' : 'black'][v]++;
  });
  return sides;
}
