import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { defaultSetup, gameReducer, newGame } from '@/game/state';
import { archive } from './archive';

describe('archive', () => {
  it('keeps finished games newest first and deletes them', async () => {
    const first = newGame(defaultSetup, 0, 'a');
    const second = gameReducer(newGame(defaultSetup, 0, 'b'), { type: 'move', uci: 'e2e4', at: 1 });
    await archive.save(first, 100);
    await archive.save(second, 200);

    const list = await archive.list();
    expect(list.map((g) => g.id)).toEqual(['b', 'a']);
    expect((await archive.get('b'))?.game.moves[0].san).toBe('e4');

    await archive.remove('a');
    expect((await archive.list()).map((g) => g.id)).toEqual(['b']);
  });
});
