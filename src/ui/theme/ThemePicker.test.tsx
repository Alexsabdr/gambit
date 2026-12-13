import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ThemePicker } from './ThemePicker';
import { ThemeProvider } from './ThemeProvider';

describe('ThemePicker', () => {
  it('switches the board theme for the whole page and remembers it', () => {
    render(
      <ThemeProvider>
        <ThemePicker />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByRole('radio', { name: /Тёмное дерево/ }));
    expect(document.documentElement.dataset.boardTheme).toBe('dark-wood');
    expect(localStorage.getItem('gambit.board-theme')).toBe('dark-wood');
    expect(screen.getByRole('radio', { name: /Тёмное дерево/ }).getAttribute('aria-checked')).toBe('true');
  });
});
