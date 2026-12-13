import { describe, expect, it } from 'vitest';
import { MATE } from '@/engine/search';
import { evalShare } from './EvalBar';

describe('evalShare', () => {
  it('is even at zero and saturates smoothly', () => {
    expect(evalShare(0)).toBe(0.5);
    expect(evalShare(100)).toBeGreaterThan(0.55);
    expect(evalShare(800)).toBeLessThan(1);
    expect(evalShare(-300)).toBeCloseTo(1 - evalShare(300));
  });

  it('fills completely for a forced mate', () => {
    expect(evalShare(MATE - 5)).toBe(1);
    expect(evalShare(-(MATE - 4))).toBe(0);
  });
});
