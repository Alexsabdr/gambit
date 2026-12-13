import { describe, expect, it } from 'vitest';
import { parsePgn, PgnError, splitGames, writePgn } from './pgn';

const OPERA = `[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1.e4 e5 2.Nf3 d6 3.d4 Bg4 {This is a weak move already.} 4.dxe5 Bxf3 5.Qxf3 dxe5
6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8
13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 (15...Qxd7 16.Qb8+ Ke7 17.Qxe5+) 16.Qb8+ $1 Nxb8 17.Rd8# 1-0`;

describe('PGN', () => {
  it('reads a game with comments, variations and annotations', () => {
    const game = parsePgn(OPERA);
    expect(game.headers.White).toBe('Paul Morphy');
    expect(game.sans).toHaveLength(33);
    expect(game.sans.at(-1)).toBe('Rd8#');
    expect(game.result).toBe('1-0');
  });

  it('writes what it reads', () => {
    const game = parsePgn(OPERA);
    const text = writePgn(game);
    expect(text).toContain('[White "Paul Morphy"]');
    expect(text.split('\n').every((l) => l.length <= 80)).toBe(true);
    expect(parsePgn(text).sans).toEqual(game.sans);
  });

  it('numbers moves from a position where black is to move', () => {
    const text = writePgn({
      headers: {},
      startFen: '4k3/8/8/8/8/8/4P3/4K3 b - - 0 40',
      sans: ['Kd7', 'e4', 'Ke6'],
      result: '*',
    });
    expect(text).toContain('[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 40"]');
    expect(text).toContain('40... Kd7 41. e4 Ke6 *');
    expect(parsePgn(text).sans).toEqual(['Kd7', 'e4', 'Ke6']);
  });

  it('escapes quotes in tags', () => {
    const text = writePgn({ headers: { Event: 'Турнир "Весна"' }, sans: [], result: '*' });
    expect(text).toContain('[Event "Турнир \\"Весна\\""]');
    expect(parsePgn(text).headers.Event).toBe('Турнир "Весна"');
  });

  it('names the illegal move', () => {
    const error = (() => {
      try {
        parsePgn('1. e4 e5 2. Ke3');
      } catch (e) {
        return e as PgnError;
      }
    })();
    expect(error).toBeInstanceOf(PgnError);
    expect(error!.ply).toBe(3);
    expect(error!.message).toContain('Ke3');
  });

  it('splits a file into games', () => {
    expect(splitGames(`${OPERA}\n\n[Event "Second"]\n\n1. d4 *`)).toHaveLength(2);
  });
});
