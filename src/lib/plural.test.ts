import { describe, expect, it } from 'vitest';
import { plural } from './plural';

const moves: [string, string, string] = ['ход', 'хода', 'ходов'];

describe('plural', () => {
  it('follows Russian endings, teens included', () => {
    expect([0, 1, 2, 5, 11, 12, 21, 22, 25, 101, 111].map((n) => plural(n, moves))).toEqual([
      '0 ходов',
      '1 ход',
      '2 хода',
      '5 ходов',
      '11 ходов',
      '12 ходов',
      '21 ход',
      '22 хода',
      '25 ходов',
      '101 ход',
      '111 ходов',
    ]);
  });
});
