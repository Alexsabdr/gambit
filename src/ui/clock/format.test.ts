import { describe, expect, it } from 'vitest';
import { formatClock } from './format';

describe('formatClock', () => {
  it('shows minutes and seconds, rounding up so 0:00 means the flag fell', () => {
    expect(formatClock(180_000)).toBe('3:00');
    expect(formatClock(65_001)).toBe('1:06');
    expect(formatClock(3_725_000)).toBe('1:02:05');
  });

  it('shows tenths in the last twenty seconds', () => {
    expect(formatClock(19_480)).toBe('0:19.4');
    expect(formatClock(900)).toBe('0:00.9');
    expect(formatClock(-5)).toBe('0:00.0');
  });
});
