import { describe, expect, it } from 'vitest';
import { START_FEN } from '@/chess';
import { fenOf, goTo, lineFrom, playMove } from './analysis';

describe('analysis line', () => {
  it('replays moves and stops at the first impossible one', () => {
    const line = lineFrom(START_FEN, ['e2e4', 'e7e5', 'e1e3', 'g1f3']);
    expect(line.moves.map((m) => m.san)).toEqual(['e4', 'e5']);
    expect(line.ply).toBe(2);
  });

  it('walks forward along the recorded line and branches off it', () => {
    let line = goTo(lineFrom(START_FEN, ['e2e4', 'e7e5', 'g1f3']), 1);
    line = playMove(line, 'e7e5');
    expect(line.moves).toHaveLength(3);
    expect(line.ply).toBe(2);
    line = playMove(line, 'f1c4');
    expect(line.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Bc4']);
    expect(fenOf(line, 0)).toBe(START_FEN);
  });

  it('keeps the ply inside the line', () => {
    const line = lineFrom(START_FEN, ['e2e4']);
    expect(goTo(line, -3).ply).toBe(0);
    expect(goTo(line, 9).ply).toBe(1);
  });
});
