import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fromUci, parseSquare, Position, toUci } from '@/chess';
import type { EngineRequest, EngineResponse } from '@/engine/protocol';
import { renderApp } from '@/test/renderApp';
import { Home } from './Home';
import { Play } from './Play';

/** Stands in for the engine worker: answers every request with the first legal move, a moment later. */
class FirstMoveWorker {
  onmessage: ((e: MessageEvent<EngineResponse>) => void) | null = null;
  onerror = null;
  postMessage(request: EngineRequest) {
    if (request.kind === 'new-game') return;
    const pos = Position.fromFen(request.fen);
    for (const uci of request.moves) pos.make(fromUci(pos, uci)!);
    const best = toUci(pos.legalMoves()[0]);
    setTimeout(() => this.onmessage?.({ data: { id: request.id, kind: 'done', best, score: 0 } } as MessageEvent));
  }
  terminate() {}
}

const press = (name: string) => {
  const square = document.querySelector(`[data-square="${parseSquare(name)}"]`)!;
  fireEvent.pointerDown(square, { button: 0, pointerId: 1 });
  fireEvent.pointerUp(square, { pointerId: 1 });
};

describe('Play against the computer', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('Worker', FirstMoveWorker);
  });

  it('answers the person’s move and lets them take both back', async () => {
    renderApp([
      { path: '/', element: <Home /> },
      { path: '/play', element: <Play /> },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Начать партию' }));
    await screen.findByRole('application');

    press('d2');
    press('d4');
    await waitFor(() => expect(screen.getAllByRole('listitem')[0].querySelectorAll('button')).toHaveLength(2));
    expect(screen.getByText('Ход белых')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Вернуть ход/ }));
    expect(screen.queryAllByRole('button', { current: true })).toHaveLength(0);
    expect(screen.getByLabelText('d2, белая пешка')).toBeTruthy();
  });

  it('plays a queued premove as soon as the computer has answered', async () => {
    renderApp([
      { path: '/', element: <Home /> },
      { path: '/play', element: <Play /> },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Начать партию' }));
    await screen.findByRole('application');

    press('e2');
    press('e4');
    // the computer is thinking: queue the bishop's move
    press('f1');
    press('c4');
    expect(document.querySelector(`[data-square="${parseSquare('c4')}"]`)!.className).toMatch(/premove/);

    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2));
    await waitFor(() => expect(screen.getByRole('button', { name: 'c4' })).toBeTruthy());
  });
});
