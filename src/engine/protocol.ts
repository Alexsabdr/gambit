/** Messages between the page and the engine worker. Moves travel as UCI strings: plain data, easy to log. */

export type SearchRequest =
  | { kind: 'move'; fen: string; moves: string[]; level: number }
  | { kind: 'analyse'; fen: string; moves: string[]; depth: number; timeMs: number };

export type EngineRequest = (SearchRequest & { id: number }) | { id: number; kind: 'new-game' };

export interface EngineInfo {
  depth: number;
  /** From white's side, centipawns or ±(MATE - plies). */
  score: number;
  pv: string[];
  nodes: number;
  timeMs: number;
}

export type EngineResponse =
  | ({ id: number; kind: 'info' } & EngineInfo)
  | { id: number; kind: 'done'; best: string; score: number }
  | { id: number; kind: 'error'; message: string };
