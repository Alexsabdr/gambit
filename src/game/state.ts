import {
  BISHOP,
  colorOf,
  fromUci,
  KING,
  KNIGHT,
  onBoard,
  Position,
  START_FEN,
  toSan,
  toUci,
  typeOf,
  WHITE,
  writePgn,
  type Color,
  type Outcome,
  type Result,
} from '@/chess';

export type Mode = 'computer' | 'friend';

export interface TimeControl {
  minutes: number;
  /** Seconds added after each move (Fischer increment). */
  increment: number;
}

export interface GameSetup {
  mode: Mode;
  /** Against the computer: the side the person plays. */
  humanColor: Color;
  level: number;
  time: TimeControl | null;
  startFen: string;
  white: string;
  black: string;
  /** Two people at one screen: turn the board to whoever moves. */
  autoFlip?: boolean;
}

export interface PlayedMove {
  uci: string;
  san: string;
  /** Position after the move: viewing history needs no replay. */
  fen: string;
  /** Thinking time for this move. */
  spentMs: number;
  /** The mover's clock after the move, increment included; null without clocks. */
  clockMs: number | null;
}

export type Termination = Outcome['kind'] | 'resignation' | 'timeout' | 'timeout-insufficient-material' | 'agreement';

export interface GameResult {
  result: Exclude<Result, '*'>;
  termination: Termination;
}

export interface GameState {
  id: string;
  setup: GameSetup;
  startedAt: number;
  moves: PlayedMove[];
  /** Remaining time per side (white, black) as of `turnStartedAt`. */
  clocks: [number, number] | null;
  /** When the side to move started thinking; null until the first move, so white may look before starting. */
  turnStartedAt: number | null;
  result: GameResult | null;
  /** The ply the person is looking at, or null for the current position. */
  cursor: number | null;
}

export type GameAction =
  | { type: 'move'; uci: string; at: number }
  | { type: 'takeback'; plies: number; at: number }
  | { type: 'resign'; color: Color; at: number }
  | { type: 'agree-draw'; at: number }
  | { type: 'flag'; at: number }
  | { type: 'view'; ply: number | null };

export class IllegalMoveError extends Error {}

export function newGame(setup: GameSetup, at: number, id: string = crypto.randomUUID()): GameState {
  const ms = setup.time ? setup.time.minutes * 60_000 : 0;
  return {
    id,
    setup,
    startedAt: at,
    moves: [],
    clocks: setup.time ? [ms, ms] : null,
    turnStartedAt: null,
    result: null,
    cursor: null,
  };
}

/** The live position with its full history, so repetitions are counted. */
export function livePosition(state: Pick<GameState, 'setup' | 'moves'>, plies = state.moves.length): Position {
  const pos = Position.fromFen(state.setup.startFen);
  for (const { uci } of state.moves.slice(0, plies)) {
    const move = fromUci(pos, uci);
    if (!move) throw new IllegalMoveError(`Ход ${uci} невозможен: запись партии повреждена`);
    pos.make(move);
  }
  return pos;
}

export const fenAt = (state: GameState, ply: number): string =>
  ply === 0 ? state.setup.startFen : state.moves[ply - 1].fen;

/** Which side moves after `ply` half-moves. */
export function turnAt(state: GameState, ply = state.moves.length): Color {
  const first = Position.fromFen(state.setup.startFen).turn;
  return ply % 2 === 0 ? first : first ^ 8;
}

const side = (color: Color) => (color === WHITE ? 0 : 1);

/** Remaining time for both sides at the moment `now`: the running clock is the side to move's. */
export function remaining(state: GameState, now: number): [number, number] | null {
  if (!state.clocks) return null;
  const clocks: [number, number] = [...state.clocks];
  if (state.turnStartedAt !== null && !state.result) {
    const i = side(turnAt(state));
    clocks[i] = Math.max(0, clocks[i] - (now - state.turnStartedAt));
  }
  return clocks;
}

/**
 * A flag falls, but the opponent cannot possibly mate: FIDE calls that a draw. Simplified to the usual cases:
 * the opponent has a bare king, or king and one minor piece.
 */
function canMate(pos: Position, color: Color): boolean {
  let minors = 0;
  for (let sq = 0; sq < 128; sq++) {
    if (!onBoard(sq)) continue;
    const piece = pos.board[sq];
    if (!piece || colorOf(piece) !== color) continue;
    const type = typeOf(piece);
    if (type === KNIGHT || type === BISHOP) minors++;
    else if (type !== KING) return true;
  }
  return minors >= 2;
}

function fromOutcome(outcome: Outcome): GameResult {
  if (outcome.kind === 'checkmate') {
    return { result: outcome.winner === WHITE ? '1-0' : '0-1', termination: 'checkmate' };
  }
  return { result: '1/2-1/2', termination: outcome.kind };
}

const win = (color: Color): GameResult['result'] => (color === WHITE ? '1-0' : '0-1');

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'view':
      return {
        ...state,
        cursor: action.ply === null || action.ply >= state.moves.length ? null : Math.max(0, action.ply),
      };

    case 'move': {
      if (state.result) throw new IllegalMoveError('Партия уже закончена');
      const pos = livePosition(state);
      const move = fromUci(pos, action.uci);
      if (!move) throw new IllegalMoveError(`Ход ${action.uci} невозможен`);
      const san = toSan(pos, move);
      const mover = pos.turn;
      const spentMs = state.turnStartedAt === null ? 0 : action.at - state.turnStartedAt;

      let clocks = state.clocks;
      if (clocks && state.setup.time) {
        const left = clocks[side(mover)] - spentMs;
        if (left <= 0) return gameReducer(state, { type: 'flag', at: action.at });
        clocks = [...clocks];
        clocks[side(mover)] = left + state.setup.time.increment * 1000;
      }

      pos.make(move);
      const played: PlayedMove = {
        uci: toUci(move),
        san,
        fen: pos.toFen(),
        spentMs,
        clockMs: clocks ? clocks[side(mover)] : null,
      };
      const outcome = pos.outcome();
      return {
        ...state,
        moves: [...state.moves, played],
        clocks,
        turnStartedAt: action.at,
        result: outcome ? fromOutcome(outcome) : null,
        cursor: null,
      };
    }

    case 'takeback': {
      if (state.result || action.plies <= 0) return state;
      const moves = state.moves.slice(0, Math.max(0, state.moves.length - action.plies));
      let clocks = state.clocks;
      if (clocks && state.setup.time) {
        // each side gets back the time it had after its last move that remains
        const initial = state.setup.time.minutes * 60_000;
        const firstTurn = side(turnAt(state, 0));
        clocks = [initial, initial];
        moves.forEach((m, i) => {
          clocks![(firstTurn + i) % 2] = m.clockMs ?? initial;
        });
      }
      return { ...state, moves, clocks, turnStartedAt: moves.length ? action.at : null, cursor: null };
    }

    case 'resign':
      if (state.result) return state;
      return stop(state, action.at, { result: win(action.color ^ 8), termination: 'resignation' });

    case 'agree-draw':
      if (state.result) return state;
      return stop(state, action.at, { result: '1/2-1/2', termination: 'agreement' });

    case 'flag': {
      const now = remaining(state, action.at);
      if (state.result || !now) return state;
      const loser = turnAt(state);
      if (now[side(loser)] > 0) return state;
      const pos = livePosition(state);
      const result: GameResult = canMate(pos, loser ^ 8)
        ? { result: win(loser ^ 8), termination: 'timeout' }
        : { result: '1/2-1/2', termination: 'timeout-insufficient-material' };
      return stop(state, action.at, result);
    }
  }
}

/** Ends the game and freezes the clocks at the moment it ended. */
function stop(state: GameState, at: number, result: GameResult): GameState {
  return { ...state, clocks: remaining(state, at), turnStartedAt: null, result };
}

export const TERMINATION_TEXT: Record<Termination, string> = {
  checkmate: 'мат',
  stalemate: 'пат',
  repetition: 'троекратное повторение',
  'fifty-moves': 'правило пятидесяти ходов',
  'insufficient-material': 'недостаточно материала',
  resignation: 'сдача',
  timeout: 'время вышло',
  'timeout-insufficient-material': 'время вышло, но матовать нечем',
  agreement: 'по соглашению',
};

export function toPgn(state: GameState): string {
  const date = new Date(state.startedAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  const headers: Record<string, string> = {
    Event: state.setup.mode === 'computer' ? 'Партия с компьютером' : 'Партия за одной доской',
    Site: 'Gambit',
    Date: `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`,
    White: state.setup.white,
    Black: state.setup.black,
  };
  if (state.setup.time) headers.TimeControl = `${state.setup.time.minutes * 60}+${state.setup.time.increment}`;
  if (state.result) headers.Termination = TERMINATION_TEXT[state.result.termination];
  return writePgn({
    headers,
    startFen: state.setup.startFen,
    sans: state.moves.map((m) => m.san),
    result: state.result?.result ?? '*',
  });
}

export const defaultSetup: GameSetup = {
  mode: 'computer',
  humanColor: WHITE,
  level: 3,
  time: null,
  startFen: START_FEN,
  white: 'Вы',
  black: 'Компьютер',
};
