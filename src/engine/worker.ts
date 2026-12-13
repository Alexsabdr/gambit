/// <reference lib="webworker" />
import { fromUci, Position, toUci, WHITE } from '@/chess';
import { bookMoves } from './book';
import { chooseMove, levelOf } from './levels';
import type { EngineRequest, EngineResponse } from './protocol';
import { Searcher, type Iteration } from './search';

/**
 * The engine runs here so the board stays smooth while it thinks. A search is one synchronous loop;
 * to stop it, the page terminates the worker and starts a new one, which is instant and needs no polling.
 */
const searcher = new Searcher();
const post = (message: EngineResponse) => self.postMessage(message);

/** The game is replayed from its start, so the engine knows which positions were already seen (repetitions). */
function replay(fen: string, moves: string[]): Position {
  const pos = Position.fromFen(fen);
  for (const uci of moves) {
    const move = fromUci(pos, uci);
    if (!move) throw new Error(`Illegal move ${uci}`);
    pos.make(move);
  }
  return pos;
}

const whiteScore = (pos: Position, score: number) => (pos.turn === WHITE ? score : -score);

function info(id: number, pos: Position, it: Iteration): EngineResponse {
  return {
    id,
    kind: 'info',
    depth: it.depth,
    score: whiteScore(pos, it.score),
    pv: it.pv.map(toUci),
    nodes: it.nodes,
    timeMs: it.timeMs,
  };
}

self.onmessage = (event: MessageEvent<EngineRequest>) => {
  const request = event.data;
  try {
    if (request.kind === 'new-game') {
      searcher.newGame();
      return;
    }
    const pos = replay(request.fen, request.moves);
    if (request.kind === 'move') {
      // In the opening the book answers at once; the book lines are balanced, so the score is even.
      const book = bookMoves(request.fen, request.moves);
      if (book.length > 0) {
        post({ id: request.id, kind: 'done', best: book[Math.floor(Math.random() * book.length)], score: 0 });
        return;
      }
      const choice = chooseMove(searcher, pos, levelOf(request.level));
      if (choice.iteration) post(info(request.id, pos, choice.iteration));
      post({ id: request.id, kind: 'done', best: toUci(choice.move), score: whiteScore(pos, choice.score) });
    } else {
      const last = searcher.search(pos, { depth: request.depth, timeMs: request.timeMs }, (it) =>
        post(info(request.id, pos, it)),
      );
      post({ id: request.id, kind: 'done', best: toUci(last.best), score: whiteScore(pos, last.score) });
    }
  } catch (e) {
    post({ id: request.id, kind: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
