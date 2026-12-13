import { fromUci, Position, toSan, toUci } from '@/chess';

/**
 * A line under study: moves from a start position and the ply on the board. Playing a move other than
 * the next recorded one cuts the line there, as when you try an idea over the board.
 */
export interface Line {
  startFen: string;
  moves: { uci: string; san: string; fen: string }[];
  ply: number;
}

export function lineFrom(startFen: string, ucis: string[] = []): Line {
  const pos = Position.fromFen(startFen);
  const moves: Line['moves'] = [];
  for (const uci of ucis) {
    const move = fromUci(pos, uci);
    if (!move) break;
    const san = toSan(pos, move);
    pos.make(move);
    moves.push({ uci: toUci(move), san, fen: pos.toFen() });
  }
  return { startFen, moves, ply: moves.length };
}

export const fenOf = (line: Line, ply = line.ply) => (ply === 0 ? line.startFen : line.moves[ply - 1].fen);

/** The position at the line's ply with its history, so the engine knows about repetitions. */
export function positionOf(line: Line): Position {
  const pos = Position.fromFen(line.startFen);
  for (const { uci } of line.moves.slice(0, line.ply)) pos.make(fromUci(pos, uci)!);
  return pos;
}

export function playMove(line: Line, uci: string): Line {
  if (line.moves[line.ply]?.uci === uci) return { ...line, ply: line.ply + 1 };
  const pos = positionOf(line);
  const move = fromUci(pos, uci);
  if (!move) return line;
  const san = toSan(pos, move);
  pos.make(move);
  const moves = [...line.moves.slice(0, line.ply), { uci: toUci(move), san, fen: pos.toFen() }];
  return { ...line, moves, ply: moves.length };
}

export const goTo = (line: Line, ply: number): Line => ({
  ...line,
  ply: Math.max(0, Math.min(line.moves.length, ply)),
});
