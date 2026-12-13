import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp } from '@/test/renderApp';
import { Home } from './Home';
import { Play } from './Play';

const routes = [
  { path: '/', element: <Home /> },
  { path: '/play', element: <Play /> },
];

describe('Home', () => {
  beforeEach(() => localStorage.clear());

  it('starts a game between two friends with their names and clocks', async () => {
    const router = renderApp(routes);
    fireEvent.click(screen.getByRole('radio', { name: /Друг/ }));
    fireEvent.change(screen.getByLabelText('Белые'), { target: { value: 'Анна' } });
    fireEvent.change(screen.getByLabelText('Чёрные'), { target: { value: 'Борис' } });
    fireEvent.click(screen.getByRole('radio', { name: /5 \+ 3/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Начать партию' }));

    expect(router.state.location.pathname).toBe('/play');
    expect(await screen.findByText('Анна')).toBeTruthy();
    expect(screen.getByText('Борис')).toBeTruthy();
    expect(screen.getAllByText('5:00')).toHaveLength(2);
  });

  it('remembers the chosen settings', () => {
    renderApp(routes);
    fireEvent.click(screen.getByRole('radio', { name: /^6 —/ }));
    expect(JSON.parse(localStorage.getItem('gambit.setup')!).level).toBe(6);
  });

  it('offers to return to an unfinished game', async () => {
    const router = renderApp(routes);
    fireEvent.click(screen.getByRole('radio', { name: /Друг/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Начать партию' }));
    const board = await screen.findByRole('application');
    // e2-e4 by two clicks on the squares
    fireEvent.pointerDown(board.querySelector('[data-square="20"]')!, { button: 0, pointerId: 1 });
    fireEvent.pointerUp(board.querySelector('[data-square="20"]')!, { pointerId: 1 });
    fireEvent.pointerDown(board.querySelector('[data-square="52"]')!, { button: 0, pointerId: 1 });
    fireEvent.pointerUp(board.querySelector('[data-square="52"]')!, { pointerId: 1 });
    expect(screen.getByRole('button', { current: true }).textContent).toBe('e4');

    await act(() => router.navigate('/'));
    expect(screen.getByText('Партия не закончена')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Начать новую партию' }));
    expect(screen.getByRole('alert').textContent).toMatch(/пропадёт/);
    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(router.state.location.pathname).toBe('/');
  });
});
