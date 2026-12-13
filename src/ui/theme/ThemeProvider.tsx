import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { PieceDefs } from './PieceDefs';
import { DEFAULT_THEME, isThemeId, themeStylesheet, type BoardThemeId } from './themes';

const KEY = 'gambit.board-theme';
const stylesheet = themeStylesheet();

interface ThemeValue {
  theme: BoardThemeId;
  setTheme: (id: BoardThemeId) => void;
  /** Letters and numbers along the board's edges. */
  coordinates: boolean;
  setCoordinates: (on: boolean) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);
const COORDS_KEY = 'gambit.coordinates';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<BoardThemeId>(() => {
    const saved = localStorage.getItem(KEY);
    return isThemeId(saved) ? saved : DEFAULT_THEME;
  });

  const [coordinates, setCoordinates] = useState(() => localStorage.getItem(COORDS_KEY) !== 'off');

  useEffect(() => {
    document.documentElement.dataset.coordinates = coordinates ? 'on' : 'off';
    localStorage.setItem(COORDS_KEY, coordinates ? 'on' : 'off');
  }, [coordinates]);

  useEffect(() => {
    document.documentElement.dataset.boardTheme = theme;
    localStorage.setItem(KEY, theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, coordinates, setCoordinates }}>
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
