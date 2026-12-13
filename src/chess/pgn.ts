import { Position, START_FEN, type Move } from './position';
import { fromSan, toSan } from './san';

export type Result = '1-0' | '0-1' | '1/2-1/2' | '*';

export interface PgnGame {
  headers: Record<string, string>;
  startFen: string;
  moves: Move[];
  sans: string[];
  result: Result;
}

export class PgnError extends Error {
  constructor(
    message: string,
    /** Half-move number where reading stopped, 1-based; 0 for errors before the moves. */
    readonly ply = 0,
  ) {
    super(message);
  }
}

const RESULTS = new Set(['1-0', '0-1', '1/2-1/2', '*']);
/** The seven tag roster, in the order the PGN standard wants them first. */
const ROSTER = ['Event', 'Site', 'Date', 'Round', 'White', 'Black', 'Result'];

/** Splits a file with several games: each starts with a tag section after a blank line. */
export function splitGames(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n(?=\s*\[)/)
    .map((g) => g.trim())
    .filter(Boolean);
}

/**
 * Reads one game. Comments, variations and NAGs are skipped: they are allowed in the file,
 * but this board keeps the main line only. Every move is replayed, so an illegal move is reported with its number.
 */
export function parsePgn(text: string): PgnGame {
  const headers: Record<string, string> = {};
  const source = text.replace(/\r\n?/g, '\n');
  const tag = /^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\s*\]\s*$/gm;
  let body = source.replace(tag, (_, key: string, value: string) => {
    headers[key] = value.replace(/\\(["\\])/g, '$1');
    return '';
  });

  body = stripVariations(body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' '));
  const tokens = body
    .replace(/\$\d+/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const startFen = headers.SetUp === '1' || headers.FEN ? (headers.FEN ?? START_FEN) : START_FEN;
  let pos: Position;
  try {
    pos = Position.fromFen(startFen);
  } catch (e) {
    throw new PgnError(`Начальная позиция в теге FEN неверна: ${(e as Error).message}`);
  }

  const moves: Move[] = [];
  const sans: string[] = [];
  let result: Result = (RESULTS.has(headers.Result) ? headers.Result : '*') as Result;
  for (const token of tokens) {
    if (RESULTS.has(token)) {
      result = token as Result;
      break;
    }
    const move = fromSan(pos, token);
    if (!move) {
      const number = Math.floor(moves.length / 2) + pos.fullmove - Math.floor(moves.length / 2);
      throw new PgnError(
        `Ход ${number}${pos.turn === 0 ? '.' : '...'} ${token} невозможен в этой позиции`,
        moves.length + 1,
      );
    }
    sans.push(toSan(pos, move));
    moves.push(move);
    pos.make(move);
  }
  if (tokens.length === 0 && Object.keys(headers).length === 0) throw new PgnError('Это не похоже на PGN');
  return { headers, startFen, moves, sans, result };
}

function stripVariations(text: string): string {
  let depth = 0;
  let out = '';
  for (const char of text) {
    if (char === '(') depth++;
    else if (char === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) out += char;
  }
  return out;
}

const escape = (value: string) => value.replace(/[\\"]/g, '\\$&');

/** Writes export format: roster tags first, move text wrapped at 80 columns, result at the end. */
export function writePgn(game: {
  headers: Record<string, string>;
  startFen?: string;
  sans: string[];
  result: Result;
}): string {
  const headers: Record<string, string> = {
    Event: '?',
    Site: '?',
    Date: '????.??.??',
    Round: '-',
    White: '?',
    Black: '?',
    ...game.headers,
    Result: game.result,
  };
  if (game.startFen && game.startFen !== START_FEN) {
    headers.SetUp = '1';
    headers.FEN = game.startFen;
  }
  const keys = [...ROSTER, ...Object.keys(headers).filter((k) => !ROSTER.includes(k))];
  const tags = keys.map((k) => `[${k} "${escape(headers[k])}"]`).join('\n');

  const start = Position.fromFen(game.startFen ?? START_FEN);
  const tokens: string[] = [];
  game.sans.forEach((san, i) => {
    const white = (start.turn === 0) === (i % 2 === 0);
    const number = start.fullmove + Math.floor((i + (start.turn === 0 ? 0 : 1)) / 2);
    if (white) tokens.push(`${number}.`);
    else if (i === 0) tokens.push(`${number}...`);
    tokens.push(san);
  });
  tokens.push(game.result);

  const lines: string[] = [];
  let line = '';
  for (const token of tokens) {
    if (line && line.length + 1 + token.length > 80) {
      lines.push(line);
      line = token;
    } else {
      line = line ? `${line} ${token}` : token;
    }
  }
  if (line) lines.push(line);
  return `${tags}\n\n${lines.join('\n')}\n`;
}
