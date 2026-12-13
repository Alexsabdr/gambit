import { FLAG_CAPTURE, FLAG_PROMOTION, opposite, typeOf, type Move, type Position } from '@/chess';
import { evaluate, hasPieces, VALUE_MG } from './evaluate';

export const MATE = 30000;
const INFINITY = 32000;
const MAX_PLY = 64;
/** Scores this close to MATE are "mate in N" and must be stored in the table relative to the node, not the root. */
const MATE_BOUND = MATE - MAX_PLY;

export interface Limits {
  depth: number;
  /** Stop after this many milliseconds; the deepest finished iteration is the answer. */
  timeMs?: number;
}

export interface Iteration {
  depth: number;
  /** Centipawns from the side to move, or ±(MATE - plies) for a forced mate. */
  score: number;
  best: Move;
  pv: Move[];
  nodes: number;
  timeMs: number;
}

const EXACT = 0;
const LOWER = 1;
const UPPER = 2;

/** One slot per hash index, always replaced: simple and good enough at this size. */
class TranspositionTable {
  private readonly mask: number;
  private readonly key: Uint32Array;
  private readonly data: Int32Array;
  private readonly move: Int32Array;

  constructor(bits = 18) {
    const size = 1 << bits;
    this.mask = size - 1;
    this.key = new Uint32Array(size);
    this.data = new Int32Array(size);
    this.move = new Int32Array(size);
  }

  probe(pos: Position): { depth: number; flag: number; score: number; move: number } | null {
    const i = pos.hashLo & this.mask;
    // hash halves are XOR results, i.e. signed; the table stores them unsigned
    if (this.key[i] !== pos.hashHi >>> 0 || this.data[i] === 0) return null;
    const d = this.data[i];
    return { depth: (d >> 20) & 0x7f, flag: (d >> 27) & 3, score: (d & 0xfffff) - 0x80000, move: this.move[i] };
  }

  store(pos: Position, depth: number, flag: number, score: number, move: number) {
    const i = pos.hashLo & this.mask;
    this.key[i] = pos.hashHi;
    // score + offset fits 20 bits, depth 7 bits, flag 2 bits; bit 30 marks the slot as used
    this.data[i] = (1 << 30) | (flag << 27) | (Math.min(depth, 127) << 20) | (score + 0x80000);
    this.move[i] = move;
  }

  clear() {
    this.key.fill(0);
    this.data.fill(0);
  }
}

const encode = (m: Move) => m.from | (m.to << 7) | (m.promotion << 14);
const toTable = (score: number, ply: number) =>
  score > MATE_BOUND ? score + ply : score < -MATE_BOUND ? score - ply : score;
const fromTable = (score: number, ply: number) =>
  score > MATE_BOUND ? score - ply : score < -MATE_BOUND ? score + ply : score;

class Timeout extends Error {}

/**
 * Negamax alpha-beta with the usual helpers: iterative deepening, a transposition table,
 * principal variation search, null-move pruning, late move reductions, killer and history move ordering,
 * check extension and a quiescence search over captures, so it does not stop counting mid-exchange.
 */
export class Searcher {
  private readonly tt = new TranspositionTable();
  private readonly killers = Array.from({ length: MAX_PLY + 1 }, () => [0, 0]);
  private readonly history = new Int32Array(16 * 128);
  private nodes = 0;
  private deadline = Infinity;

  newGame() {
    this.tt.clear();
    this.history.fill(0);
  }

  /** Runs iterations up to `limits.depth`, reporting each; returns the last one that finished. */
  search(pos: Position, limits: Limits, onIteration?: (it: Iteration) => void): Iteration {
    const started = performance.now();
    this.deadline = limits.timeMs ? started + limits.timeMs : Infinity;
    this.nodes = 0;
    this.killers.forEach((k) => k.fill(0));
    this.history.fill(0);

    const legal = pos.legalMoves();
    if (legal.length === 0) throw new Error('No legal moves: the game is over');
    let result: Iteration = { depth: 0, score: 0, best: legal[0], pv: [legal[0]], nodes: 0, timeMs: 0 };
    if (legal.length === 1) return { ...result, depth: 1, score: evaluate(pos) };

    for (let depth = 1; depth <= Math.min(limits.depth, MAX_PLY - 1); depth++) {
      try {
        const score = this.negamax(pos, depth, -INFINITY, INFINITY, 0, false);
        const pv = this.principalVariation(pos, depth);
        result = {
          depth,
          score,
          best: pv[0] ?? result.best,
          pv,
          nodes: this.nodes,
          timeMs: Math.round(performance.now() - started),
        };
        onIteration?.(result);
        // A found mate will not get shorter with more depth than it takes to see it.
        if (Math.abs(score) > MATE_BOUND && MATE - Math.abs(score) <= depth) break;
        // Not enough time for one more iteration: each costs several times the previous one.
        if (performance.now() - started > (this.deadline - started) * 0.45) break;
      } catch (e) {
        if (e instanceof Timeout) break;
        throw e;
      }
    }
    return result;
  }

  /** Every root move scored with a full window: slow, but exact, which the weak levels need to pick a plausible mistake. */
  scoreRootMoves(pos: Position, depth: number): { move: Move; score: number }[] {
    this.deadline = Infinity;
    return pos.legalMoves().map((move) => {
      pos.make(move);
      const score = -this.negamax(pos, depth - 1, -INFINITY, INFINITY, 1, false);
      pos.unmake();
      return { move, score };
    });
  }

  private negamax(pos: Position, depth: number, alpha: number, beta: number, ply: number, nullDone: boolean): number {
    if ((++this.nodes & 2047) === 0 && performance.now() > this.deadline) throw new Timeout();

    if (ply > 0) {
      // A repetition inside the search is a draw: the side that is worse will happily repeat.
      if (pos.halfmove >= 100 || pos.repetitions() >= 2) return 0;
      // Mate distance pruning: nothing here can beat a mate already found closer to the root.
      alpha = Math.max(alpha, -MATE + ply);
      beta = Math.min(beta, MATE - ply - 1);
      if (alpha >= beta) return alpha;
    }

    const inCheck = pos.inCheck();
    if (inCheck) depth++;
    if (depth <= 0 || ply >= MAX_PLY) return this.quiesce(pos, alpha, beta, ply);

    const pvNode = beta - alpha > 1;
    const entry = this.tt.probe(pos);
    if (entry && entry.depth >= depth && ply > 0 && !pvNode) {
      const score = fromTable(entry.score, ply);
      if (entry.flag === EXACT) return score;
      if (entry.flag === LOWER && score >= beta) return score;
      if (entry.flag === UPPER && score <= alpha) return score;
    }

    if (!pvNode && !inCheck && !nullDone && depth >= 3 && hasPieces(pos) && evaluate(pos) >= beta) {
      pos.makeNull();
      const score = -this.negamax(pos, depth - 3, -beta, -beta + 1, ply + 1, true);
      pos.unmakeNull();
      if (score >= beta) return beta;
    }

    const moves = this.ordered(pos.pseudoLegalMoves(), entry?.move ?? 0, ply);
    const us = pos.turn;
    const alphaBefore = alpha;
    let best = -INFINITY;
    let bestMove = 0;
    let legal = 0;

    for (const move of moves) {
      pos.make(move);
      if (pos.isAttacked(pos.kingSquare(us), opposite(us))) {
        pos.unmake();
        continue;
      }
      legal++;
      const quiet = !(move.flags & (FLAG_CAPTURE | FLAG_PROMOTION));
      let score: number;
      if (legal === 1) {
        score = -this.negamax(pos, depth - 1, -beta, -alpha, ply + 1, false);
      } else {
        // Late quiet moves rarely matter: look at them shallower, and fully only if they surprise.
        const reduce = depth >= 3 && legal > 3 && quiet && !inCheck && !pos.inCheck() ? 1 + (legal > 8 ? 1 : 0) : 0;
        score = -this.negamax(pos, depth - 1 - reduce, -alpha - 1, -alpha, ply + 1, false);
        if (score > alpha && reduce) score = -this.negamax(pos, depth - 1, -alpha - 1, -alpha, ply + 1, false);
        if (score > alpha && score < beta) score = -this.negamax(pos, depth - 1, -beta, -alpha, ply + 1, false);
      }
      pos.unmake();

      if (score > best) {
        best = score;
        bestMove = encode(move);
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (quiet) {
          const k = this.killers[ply];
          if (k[0] !== bestMove) {
            k[1] = k[0];
            k[0] = bestMove;
          }
          this.history[(move.piece << 7) | move.to] += depth * depth;
        }
        break;
      }
    }

    if (legal === 0) return inCheck ? -MATE + ply : 0;
    const flag = best >= beta ? LOWER : best > alphaBefore ? EXACT : UPPER;
    this.tt.store(pos, depth, flag, toTable(best, ply), bestMove);
    return best;
  }

  private quiesce(pos: Position, alpha: number, beta: number, ply: number): number {
    if ((++this.nodes & 2047) === 0 && performance.now() > this.deadline) throw new Timeout();
    const standPat = evaluate(pos);
    if (standPat >= beta) return standPat;
    if (standPat > alpha) alpha = standPat;
    if (ply >= MAX_PLY) return standPat;

    const us = pos.turn;
    for (const move of this.ordered(pos.pseudoLegalMoves(true), 0, ply)) {
      // Delta pruning: even winning this piece outright cannot lift the score to alpha.
      if (!move.promotion && standPat + VALUE_MG[typeOf(move.captured)] + 200 < alpha) continue;
      pos.make(move);
      if (pos.isAttacked(pos.kingSquare(us), opposite(us))) {
        pos.unmake();
        continue;
      }
      const score = -this.quiesce(pos, -beta, -alpha, ply + 1);
      pos.unmake();
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  /** Table move, then captures by most valuable victim / least valuable attacker, killers, then history. */
  private ordered(moves: Move[], ttMove: number, ply: number): Move[] {
    const [k0, k1] = this.killers[Math.min(ply, MAX_PLY)];
    const scores = new Map<Move, number>();
    for (const m of moves) {
      const code = encode(m);
      let s: number;
      if (code === ttMove) s = 1_000_000;
      else if (m.flags & FLAG_CAPTURE) s = 100_000 + VALUE_MG[typeOf(m.captured)] * 10 - VALUE_MG[typeOf(m.piece)] / 10;
      else if (m.promotion) s = 95_000 + m.promotion;
      else if (code === k0) s = 90_000;
      else if (code === k1) s = 85_000;
      else s = this.history[(m.piece << 7) | m.to];
      scores.set(m, s);
    }
    return moves.sort((a, b) => scores.get(b)! - scores.get(a)!);
  }

  /** The expected line, read back from the table and checked move by move. */
  private principalVariation(pos: Position, depth: number): Move[] {
    const pv: Move[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < depth; i++) {
      const entry = this.tt.probe(pos);
      if (!entry || !entry.move) break;
      const move = pos.legalMoves().find((m) => encode(m) === entry.move);
      const key = `${pos.hashLo}:${pos.hashHi}`;
      if (!move || seen.has(key)) break;
      seen.add(key);
      pv.push(move);
      pos.make(move);
    }
    pv.forEach(() => pos.unmake());
    return pv;
  }
}

/** "+1.25", "−0.40", "#3", "#−2": the score as players read it, from white's side. */
export function formatScore(score: number, whiteToMove: boolean): string {
  const white = whiteToMove ? score : -score;
  if (Math.abs(white) > MATE_BOUND) {
    const moves = Math.ceil((MATE - Math.abs(white)) / 2);
    return white > 0 ? `#${moves}` : `#−${moves}`;
  }
  const pawns = (white / 100).toFixed(2);
  return white > 0 ? `+${pawns}` : white < 0 ? `−${pawns.slice(1)}` : '0.00';
}
