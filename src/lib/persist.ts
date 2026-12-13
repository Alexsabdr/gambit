import type { GameState } from '@/game/state';

/** The game in progress survives a reload: it is written on every move and read back on start. */
const KEY = 'gambit.current';

export function loadCurrent(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    const game = raw ? (JSON.parse(raw) as GameState) : null;
    return game && Array.isArray(game.moves) && game.setup ? game : null;
  } catch {
    return null;
  }
}

export function saveCurrent(game: GameState | null) {
  if (game) localStorage.setItem(KEY, JSON.stringify(game));
  else localStorage.removeItem(KEY);
}
