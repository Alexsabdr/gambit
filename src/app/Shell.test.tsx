import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NotFound } from '@/screens/NotFound';
import { renderApp } from '@/test/renderApp';
import { Shell } from './Shell';

const routes = [{ element: <Shell />, children: [{ path: '*', element: <NotFound /> }] }];

describe('Shell', () => {
  it('keeps the board theme behind the “more” menu', () => {
    renderApp(routes, '/nowhere');
    expect(screen.queryByRole('radiogroup', { name: 'Оформление доски' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ещё' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Тема доски/ }));
    fireEvent.click(screen.getByRole('radio', { name: /Турнир/ }));
    expect(document.documentElement.dataset.boardTheme).toBe('tournament');
    // Escape closes the menu
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('radiogroup', { name: 'Оформление доски' })).toBeNull();
  });

  it('switches day and evening themes', () => {
    renderApp(routes, '/nowhere');
    fireEvent.click(screen.getByRole('button', { name: 'Ещё' }));
    const before = document.documentElement.dataset.theme;
    fireEvent.click(screen.getByRole('menuitem', { name: /тема$/ }));
    expect(document.documentElement.dataset.theme).not.toBe(before);
  });

  it('answers an unknown address with its own page', () => {
    renderApp(routes, '/nowhere');
    expect(screen.getByRole('heading', { name: 'Такого поля на доске нет' })).toBeTruthy();
    expect(document.title).toBe('Страница не найдена — Gambit');
  });
});
