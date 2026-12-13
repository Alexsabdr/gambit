import { describe, expect, it } from 'vitest';
import { BLACK, parsePgn, WHITE } from '@/chess';
import { defaultSetup, gameReducer, IllegalMoveError, newGame, remaining, toPgn, type GameState } from './state';

const play = (state: GameState, moves: string[], every = 1000) =>
  moves.reduce((s, uci, i) => gameReducer(s, { type: 'move', uci, at: (i + 1) * every }), state);

const blitz = () => newGame({ ...defaultSetup, mode: 'friend', time: { minutes: 3, increment: 2 } }, 0, 'g');

describe('game', () => {
  it('records moves with notation and positions', () => {
    const state = play(newGame(defaultSetup, 0, 'g'), ['e2e4', 'e7e5', 'g1f3']);
    expect(state.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3']);
    expect(state.moves[2].fen).toBe('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2');
  });

  it('refuses illegal moves and moves after the end', () => {
    const state = newGame(defaultSetup, 0, 'g');
    expect(() => gameReducer(state, { type: 'move', uci: 'e2e5', at: 1 })).toThrow(IllegalMoveError);
    const mated = play(state, ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    expect(mated.result).toEqual({ result: '0-1', termination: 'checkmate' });
    expect(() => gameReducer(mated, { type: 'move', uci: 'a2a3', at: 9 })).toThrow('закончена');
  });

  it('runs the clock of the side to move only, from the first move on', () => {
    let state = blitz();
    expect(remaining(state, 60_000)).toEqual([180_000, 180_000]);
    state = gameReducer(state, { type: 'move', uci: 'e2e4', at: 60_000 });
    // white's first move is free; increment is added
    expect(remaining(state, 60_000)).toEqual([182_000, 180_000]);
    expect(remaining(state, 70_000)).toEqual([182_000, 170_000]);
    state = gameReducer(state, { type: 'move', uci: 'e7e5', at: 70_000 });
    expect(remaining(state, 75_000)).toEqual([177_000, 172_000]);
  });

  it('loses on time, or draws when the opponent has nothing to mate with', () => {
    let state = play(blitz(), ['e2e4', 'e7e5']);
    state = gameReducer(state, { type: 'flag', at: 10_000 });
    expect(state.result).toBeNull();
    state = gameReducer(state, { type: 'flag', at: 2_000 + 183_000 });
    expect(state.result).toEqual({ result: '0-1', termination: 'timeout' });

    const bare = newGame(
      {
        ...defaultSetup,
        mode: 'friend',
        time: { minutes: 1, increment: 0 },
        startFen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',
      },
      0,
      'g',
    );
    // white's flag falls, but black has only a knight left: no mate is possible, so it is a draw
    const after = play(bare, ['e1d2', 'e8d7']);
    expect(gameReducer(after, { type: 'flag', at: 2000 + 60_001 }).result).toEqual({
      result: '1/2-1/2',
      termination: 'timeout-insufficient-material',
    });
  });

  it('a move made after the flag fell loses on time', () => {
    const state = play(blitz(), ['e2e4']);
    const late = gameReducer(state, { type: 'move', uci: 'e7e5', at: 1000 + 181_000 });
    expect(late.result?.termination).toBe('timeout');
    expect(late.moves).toHaveLength(1);
  });

  it('takes moves back with the clocks as they were', () => {
    let state = play(blitz(), ['e2e4', 'e7e5', 'g1f3', 'b8c6'], 5000);
    state = gameReducer(state, { type: 'takeback', plies: 2, at: 30_000 });
    expect(state.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5']);
    expect(state.clocks).toEqual([182_000, 177_000]);
    expect(state.turnStartedAt).toBe(30_000);
  });

  it('ends by resignation and by agreement', () => {
    const state = play(newGame(defaultSetup, 0, 'g'), ['e2e4']);
    expect(gameReducer(state, { type: 'resign', color: WHITE, at: 5 }).result).toEqual({
      result: '0-1',
      termination: 'resignation',
    });
    expect(gameReducer(state, { type: 'resign', color: BLACK, at: 5 }).result?.result).toBe('1-0');
    expect(gameReducer(state, { type: 'agree-draw', at: 5 }).result?.result).toBe('1/2-1/2');
  });

  it('looks back without changing the game', () => {
    let state = play(newGame(defaultSetup, 0, 'g'), ['e2e4', 'e7e5', 'g1f3']);
    state = gameReducer(state, { type: 'view', ply: 1 });
    expect(state.cursor).toBe(1);
    state = gameReducer(state, { type: 'view', ply: 3 });
    expect(state.cursor).toBeNull();
    state = gameReducer(gameReducer(state, { type: 'view', ply: 0 }), { type: 'move', uci: 'b8c6', at: 9 });
    expect(state.cursor).toBeNull();
  });

  it('exports PGN that reads back', () => {
    const state = play(newGame({ ...defaultSetup, white: 'Анна', black: 'Компьютер' }, 0, 'g'), [
      'f2f3',
      'e7e5',
      'g2g4',
      'd8h4',
    ]);
    const pgn = toPgn(state);
    expect(pgn).toContain('[White "Анна"]');
    expect(pgn).toContain('[Termination "мат"]');
    expect(parsePgn(pgn).sans).toEqual(['f3', 'e5', 'g4', 'Qh4#']);
  });
});
