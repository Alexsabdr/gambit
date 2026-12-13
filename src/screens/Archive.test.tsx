import 'fake-indexeddb/auto';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WHITE } from '@/chess';
import { defaultSetup, gameReducer, newGame } from '@/game/state';
import { archive } from '@/lib/archive';
import { renderApp } from '@/test/renderApp';
import { Archive } from './Archive';

describe('Archive', () => {
  it('shows finished games from the player’s side and deletes after a second click', async () => {
    let game = newGame({ ...defaultSetup, humanColor: WHITE }, 0, 'fools-mate');
    for (const [i, uci] of ['f2f3', 'e7e5', 'g2g4', 'd8h4'].entries()) {
      game = gameReducer(game, { type: 'move', uci, at: i + 1 });
    }
    await archive.save(game, Date.UTC(2026, 11, 1, 12));

    renderApp([{ path: '/', element: <Archive /> }]);
    expect(await screen.findByText('Поражение')).toBeTruthy();
    expect(screen.getByText(/мат · 2 хода/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Удалить партию' }));
    fireEvent.click(screen.getByRole('button', { name: 'Удалить?' }));
    await waitFor(() => expect(screen.queryByText('Поражение')).toBeNull());
    expect(await archive.list()).toHaveLength(0);
  });
});
