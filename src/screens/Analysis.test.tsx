import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '@/test/renderApp';
import { Analysis } from './Analysis';

// The engine is not under test here: a silent worker keeps the screen from starting a real one.
class SilentWorker {
  onmessage = null;
  onerror = null;
  postMessage() {}
  terminate() {}
}

describe('Analysis', () => {
  beforeEach(() => vi.stubGlobal('Worker', SilentWorker));

  it('opens a shared link with its moves', () => {
    renderApp([{ path: '/analysis', element: <Analysis /> }], '/analysis?moves=e2e4,e7e5,g1f3');
    expect(screen.getByRole('button', { current: true }).textContent).toBe('f3');
  });

  it('falls back to the start position for a broken link', () => {
    renderApp([{ path: '/analysis', element: <Analysis /> }], '/analysis?fen=nonsense');
    expect(screen.queryByRole('button', { current: true })).toBeNull();
    expect(screen.getByLabelText('e1, белый король')).toBeTruthy();
  });

  it('loads a PGN and reports a broken one with the half-move', () => {
    renderApp([{ path: '/analysis', element: <Analysis /> }], '/analysis');
    fireEvent.click(screen.getByText('Загрузить FEN или PGN'));
    const input = screen.getByLabelText('FEN или PGN');
    fireEvent.change(input, { target: { value: '1. e4 e5 2. Ke3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Загрузить' }));
    expect(screen.getByText(/полуход 3/)).toBeTruthy();

    fireEvent.change(input, { target: { value: '1. d4 d5 2. c4 *' } });
    fireEvent.click(screen.getByRole('button', { name: 'Загрузить' }));
    expect(screen.getByRole('button', { current: true }).textContent).toBe('c4');
  });
});
