import { describe, expect, it } from 'vitest';
import { BLACK, WHITE } from '@/chess';
import { MATE } from '@/engine/search';
import { judge, tally, winChance } from './review';

describe('review', () => {
  it('measures chances, not centipawns', () => {
    expect(winChance(0)).toBe(0.5);
    expect(winChance(MATE - 3)).toBe(1);
    // +9 to +6 hardly matters, +1 to −2 does
    expect(winChance(900) - winChance(600)).toBeLessThan(0.06);
    expect(winChance(100) - winChance(-200)).toBeGreaterThan(0.22);
  });

  it('blames the side that moved', () => {
    // white blunders on move 1, both then play on evenly, and black lets some of it slip on move 4
    const verdicts = judge([20, -300, -280, -280, -150], WHITE);
    expect(verdicts).toEqual(['??', null, null, '?!']);
    expect(tally(verdicts, WHITE)).toEqual({
      white: { '??': 1, '?': 0, '?!': 0 },
      black: { '??': 0, '?': 0, '?!': 1 },
    });
  });

  it('starts with black when the game did', () => {
    expect(judge([0, 0, -180], BLACK)).toEqual([null, '?']);
  });
});
