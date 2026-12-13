import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { PieceDefs } from './PieceDefs';
import { DEFAULT_THEME, isThemeId, themeStylesheet, type BoardThemeId } from './themes';

const KEY = 'gambit.board-theme';
const stylesheet = themeStylesheet();

const ThemeContext = createContext<{ theme: BoardThemeId; setTheme: (id: BoardThemeId) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<BoardThemeId>(() => {
    const saved = localStorage.getItem(KEY);
    return isThemeId(saved) ? saved : DEFAULT_THEME;
  });

  useEffect(() => {
    document.documentElement.dataset.boardTheme = theme;
    localStorage.setItem(KEY, theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <style>{stylesheet}</style>
      <PieceDefs />
      {children}
    </ThemeContext.Provider>
  );
}

export function useBoardTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useBoardTheme outside ThemeProvider');
  return value;
}
