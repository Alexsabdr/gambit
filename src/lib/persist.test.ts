import { beforeEach, describe, expect, it } from 'vitest';
import { defaultSetup, gameReducer, newGame } from '@/game/state';
import { loadCurrent, saveCurrent } from './persist';

describe('current game storage', () => {
  beforeEach(() => localStorage.clear());

  it('restores the game in progress after a reload', () => {
    const game = gameReducer(newGame(defaultSetup, 0, 'g'), { type: 'move', uci: 'e2e4', at: 1 });
    saveCurrent(game);
    expect(loadCurrent()).toEqual(game);
    saveCurrent(null);
    expect(loadCurrent()).toBeNull();
  });

  it('ignores broken or foreign data instead of crashing the app', () => {
    localStorage.setItem('gambit.current', '{not json');
    expect(loadCurrent()).toBeNull();
    localStorage.setItem('gambit.current', JSON.stringify({ hello: 'world' }));
    expect(loadCurrent()).toBeNull();

    const game = newGame(defaultSetup, 0, 'g');
    localStorage.setItem('gambit.current', JSON.stringify({ ...game, moves: [{ uci: 'e2e5', san: 'e5' }] }));
    expect(loadCurrent()).toBeNull();
  });
});
