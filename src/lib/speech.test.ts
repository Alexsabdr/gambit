import { describe, expect, it } from 'vitest';
import { speakMove } from './speech';

describe('speakMove', () => {
  it.each([
    ['e4', 'пешка e4'],
    ['exd5', 'пешка с e берёт d5'],
    ['Nf3', 'конь f3'],
    ['Nbd7', 'конь с b d7'],
    ['Qxf7#', 'ферзь берёт f7, мат'],
    ['O-O+', 'короткая рокировка, шах'],
    ['O-O-O', 'длинная рокировка'],
    ['e8=N', 'пешка e8 с превращением в коня'],
    ['bxa1=Q+', 'пешка с b берёт a1 с превращением в ферзя, шах'],
  ])('%s → %s', (san, words) => {
    expect(speakMove(san)).toBe(words);
  });
});
