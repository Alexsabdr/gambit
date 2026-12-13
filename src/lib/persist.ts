import { livePosition, type GameState } from '@/game/state';

/** The game in progress survives a reload: it is written on every move and read back on start. */
const KEY = 'gambit.current';

export function loadCurrent(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    const game = raw ? (JSON.parse(raw) as GameState) : null;
    if (!game || !Array.isArray(game.moves) || !game.setup) return null;
    // replaying proves every move is legal: a damaged record is dropped here, before it can break the board
    livePosition(game);
    return game;
  } catch {
    return null;
  }
}

export function saveCurrent(game: GameState | null) {
  if (game) localStorage.setItem(KEY, JSON.stringify(game));
  else localStorage.removeItem(KEY);
}
