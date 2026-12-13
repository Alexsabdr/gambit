import {
  BISHOP,
  BLACK,
  colorOf,
  EMPTY,
  fileOf,
  KING,
  KNIGHT,
  makePiece,
  onBoard,
  opposite,
  PAWN,
  pieceFromChar,
  pieceToChar,
  QUEEN,
  rankOf,
  ROOK,
  square,
  squareName,
  parseSquare,
  typeOf,
  WHITE,
  type Color,
  type Square,
} from './board';
import { CASTLING_HI, CASTLING_LO, EP_HI, EP_LO, PIECE_HI, PIECE_LO, pieceKey, SIDE_HI, SIDE_LO } from './zobrist';

export const FLAG_CAPTURE = 1;
export const FLAG_DOUBLE_PUSH = 2;
export const FLAG_EN_PASSANT = 4;
export const FLAG_KINGSIDE = 8;
export const FLAG_QUEENSIDE = 16;
export const FLAG_PROMOTION = 32;

export interface Move {
  from: Square;
  to: Square;
  /** The piece that moves, before promotion. */
  piece: number;
  /** The captured piece, EMPTY if none; for en passant the pawn that is not on `to`. */
  captured: number;
  /** Piece type a pawn becomes, 0 otherwise. */
  promotion: number;
  flags: number;
}

const CASTLE_WK = 1;
const CASTLE_WQ = 2;
const CASTLE_BK = 4;
const CASTLE_BQ = 8;

const KNIGHT_STEPS = [33, 31, 18, 14, -33, -31, -18, -14];
const KING_STEPS = [17, 16, 15, 1, -17, -16, -15, -1];
const DIAGONALS = [17, 15, -17, -15];
const LINES = [16, 1, -16, -1];
const PROMOTIONS = [QUEEN, ROOK, BISHOP, KNIGHT];

const A1 = 0x00;
const E1 = 0x04;
const H1 = 0x07;
const A8 = 0x70;
const E8 = 0x74;
const H8 = 0x77;

/** Castling rights kept after a move that starts or ends on a square: moving a king or rook, or capturing a rook. */
const KEEP_RIGHTS = new Uint8Array(128).fill(15);
KEEP_RIGHTS[A1] = 15 & ~CASTLE_WQ;
KEEP_RIGHTS[H1] = 15 & ~CASTLE_WK;
KEEP_RIGHTS[E1] = 15 & ~(CASTLE_WK | CASTLE_WQ);
KEEP_RIGHTS[A8] = 15 & ~CASTLE_BQ;
KEEP_RIGHTS[H8] = 15 & ~CASTLE_BK;
KEEP_RIGHTS[E8] = 15 & ~(CASTLE_BK | CASTLE_BQ);

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export class FenError extends Error {}

interface Undo {
  move: Move;
  castling: number;
  ep: Square;
  halfmove: number;
  hashLo: number;
  hashHi: number;
}

export type Outcome =
  | { kind: 'checkmate'; winner: Color }
  | { kind: 'stalemate' }
  | { kind: 'repetition' }
  | { kind: 'fifty-moves' }
  | { kind: 'insufficient-material' };

/**
 * A chess position with make/unmake. Mutable on purpose: the engine searches millions of nodes
 * and cannot afford a copy per move. The UI works on clones and never sees a half-made move.
 */
export class Position {
  readonly board = new Int8Array(128);
  turn: Color = WHITE;
  castling = 0;
  /** The square a pawn may capture onto en passant, or -1. */
  ep: Square = -1;
  halfmove = 0;
  fullmove = 1;
  hashLo = 0;
  hashHi = 0;
  private readonly kings = [-1, -1];
  private readonly undo: Undo[] = [];

  static start(): Position {
    return Position.fromFen(START_FEN);
  }

  static fromFen(fen: string): Position {
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) throw new FenError('В FEN должно быть хотя бы четыре поля');
    const [placement, turn, castling, ep, halfmove = '0', fullmove = '1'] = parts;
    const pos = new Position();

    const ranks = placement.split('/');
    if (ranks.length !== 8) throw new FenError('В расстановке должно быть восемь горизонталей');
    ranks.forEach((row, i) => {
      const rank = 7 - i;
      let file = 0;
      for (const char of row) {
        if (/[1-8]/.test(char)) {
          file += Number(char);
        } else {
          const piece = pieceFromChar(char);
          if (piece === null) throw new FenError(`Неизвестная фигура «${char}»`);
          if (file > 7) throw new FenError(`Горизонталь ${rank + 1} длиннее восьми полей`);
          pos.board[square(file, rank)] = piece;
          file++;
        }
      }
      if (file !== 8) throw new FenError(`На горизонтали ${rank + 1} не восемь полей`);
    });

    for (let sq = 0; sq < 128; sq++) {
      if (!onBoard(sq) || typeOf(pos.board[sq]) !== KING) continue;
      const side = colorOf(pos.board[sq]) >> 3;
      if (pos.kings[side] !== -1) throw new FenError('У одной стороны два короля');
      pos.kings[side] = sq;
    }
    if (pos.kings[0] === -1 || pos.kings[1] === -1)
      throw new FenError('На доске должно быть по королю у каждой стороны');
    for (let file = 0; file < 8; file++) {
      if (typeOf(pos.board[square(file, 0)]) === PAWN || typeOf(pos.board[square(file, 7)]) === PAWN) {
        throw new FenError('Пешка не может стоять на первой или последней горизонтали');
      }
    }

    if (turn !== 'w' && turn !== 'b') throw new FenError('Очередь хода — w или b');
    pos.turn = turn === 'w' ? WHITE : BLACK;

    if (!/^(-|K?Q?k?q?)$/.test(castling)) throw new FenError('Права на рокировку записаны неверно');
    // A right is kept only if the king and rook really stand at home: hand-written FENs often lie here.
    const home = (sq: Square, piece: number) => pos.board[sq] === piece;
    if (castling.includes('K') && home(E1, KING) && home(H1, ROOK)) pos.castling |= CASTLE_WK;
    if (castling.includes('Q') && home(E1, KING) && home(A1, ROOK)) pos.castling |= CASTLE_WQ;
    if (castling.includes('k') && home(E8, makePiece(BLACK, KING)) && home(H8, makePiece(BLACK, ROOK))) {
      pos.castling |= CASTLE_BK;
    }
    if (castling.includes('q') && home(E8, makePiece(BLACK, KING)) && home(A8, makePiece(BLACK, ROOK))) {
      pos.castling |= CASTLE_BQ;
    }

    if (ep !== '-') {
      const sq = parseSquare(ep);
      if (sq === null || rankOf(sq) !== (pos.turn === WHITE ? 5 : 2))
        throw new FenError('Поле взятия на проходе неверно');
      pos.ep = sq;
    }
    pos.halfmove = Number(halfmove);
    pos.fullmove = Number(fullmove);
    if (!Number.isInteger(pos.halfmove) || pos.halfmove < 0 || !Number.isInteger(pos.fullmove) || pos.fullmove < 1) {
      throw new FenError('Счётчики ходов должны быть целыми числами');
    }
    if (pos.isAttacked(pos.kings[opposite(pos.turn) >> 3], pos.turn)) {
      throw new FenError('Король стороны, которая не ходит, под шахом');
    }
    pos.rehash();
    return pos;
  }

  toFen(): string {
    const rows: string[] = [];
    for (let rank = 7; rank >= 0; rank--) {
      let row = '';
      let empty = 0;
      for (let file = 0; file < 8; file++) {
        const piece = this.board[square(file, rank)];
        if (piece === EMPTY) {
          empty++;
        } else {
          if (empty) row += empty;
          empty = 0;
          row += pieceToChar(piece);
        }
      }
      rows.push(empty ? row + empty : row);
    }
    let rights = '';
    if (this.castling & CASTLE_WK) rights += 'K';
    if (this.castling & CASTLE_WQ) rights += 'Q';
    if (this.castling & CASTLE_BK) rights += 'k';
    if (this.castling & CASTLE_BQ) rights += 'q';
    return [
      rows.join('/'),
      this.turn === WHITE ? 'w' : 'b',
      rights || '-',
      this.ep === -1 ? '-' : squareName(this.ep),
      this.halfmove,
      this.fullmove,
    ].join(' ');
  }

  clone(): Position {
    return Position.fromFen(this.toFen()).withHistoryOf(this);
  }

  /** Keeps the repetition history of `other`, so a cloned position still knows a threefold repetition. */
  private withHistoryOf(other: Position): Position {
    this.undo.push(...other.undo);
    return this;
  }

  kingSquare(color: Color): Square {
    return this.kings[color >> 3];
  }

  pieceAt(sq: Square): number {
    return this.board[sq];
  }

  /** Is `sq` attacked by any piece of `by`? Looks outward from the square, as each piece type would. */
  isAttacked(sq: Square, by: Color): boolean {
    const b = this.board;
    if (by === WHITE) {
      if (onBoard(sq - 15) && b[sq - 15] === PAWN) return true;
      if (onBoard(sq - 17) && b[sq - 17] === PAWN) return true;
    } else {
      const pawn = BLACK | PAWN;
      if (onBoard(sq + 15) && b[sq + 15] === pawn) return true;
      if (onBoard(sq + 17) && b[sq + 17] === pawn) return true;
    }
    const knight = by | KNIGHT;
    for (const step of KNIGHT_STEPS) {
      const t = sq + step;
      if (onBoard(t) && b[t] === knight) return true;
    }
    const king = by | KING;
    for (const step of KING_STEPS) {
      const t = sq + step;
      if (onBoard(t) && b[t] === king) return true;
    }
    const bishop = by | BISHOP;
    const rook = by | ROOK;
    const queen = by | QUEEN;
    for (const step of DIAGONALS) {
      for (let t = sq + step; onBoard(t); t += step) {
        const piece = b[t];
        if (piece === EMPTY) continue;
        if (piece === bishop || piece === queen) return true;
        break;
      }
    }
    for (const step of LINES) {
      for (let t = sq + step; onBoard(t); t += step) {
        const piece = b[t];
        if (piece === EMPTY) continue;
        if (piece === rook || piece === queen) return true;
        break;
      }
    }
    return false;
  }

  inCheck(color: Color = this.turn): boolean {
    return this.isAttacked(this.kings[color >> 3], opposite(color));
  }

  /**
   * Moves that obey how pieces move but may leave the own king in check.
   * `noisy` keeps captures and promotions only: what the engine's quiescence search looks at.
   */
  pseudoLegalMoves(noisy = false): Move[] {
    const moves: Move[] = [];
    const b = this.board;
    const us = this.turn;
    const them = opposite(us);

    const add = (from: Square, to: Square, piece: number, captured: number, flags: number) =>
      moves.push({ from, to, piece, captured, promotion: 0, flags });
    const addPawn = (from: Square, to: Square, piece: number, captured: number, flags: number) => {
      if (rankOf(to) === 0 || rankOf(to) === 7) {
        for (const promotion of PROMOTIONS) {
          moves.push({ from, to, piece, captured, promotion, flags: flags | FLAG_PROMOTION });
        }
      } else {
        add(from, to, piece, captured, flags);
      }
    };

    for (let from = 0; from < 128; from++) {
      if (!onBoard(from)) {
        from += 7;
        continue;
      }
      const piece = b[from];
      if (piece === EMPTY || colorOf(piece) !== us) continue;
      const type = typeOf(piece);

      if (type === PAWN) {
        const forward = us === WHITE ? 16 : -16;
        const one = from + forward;
        if (onBoard(one) && b[one] === EMPTY) {
          const promotes = rankOf(one) === 0 || rankOf(one) === 7;
          if (!noisy || promotes) addPawn(from, one, piece, EMPTY, 0);
          const startRank = us === WHITE ? 1 : 6;
          const two = one + forward;
          if (!noisy && rankOf(from) === startRank && b[two] === EMPTY) add(from, two, piece, EMPTY, FLAG_DOUBLE_PUSH);
        }
        for (const side of [forward - 1, forward + 1]) {
          const to = from + side;
          if (!onBoard(to)) continue;
          const target = b[to];
          if (target !== EMPTY && colorOf(target) === them) addPawn(from, to, piece, target, FLAG_CAPTURE);
          else if (to === this.ep) add(from, to, piece, them | PAWN, FLAG_CAPTURE | FLAG_EN_PASSANT);
        }
        continue;
      }

      if (type === KNIGHT || type === KING) {
        for (const step of type === KNIGHT ? KNIGHT_STEPS : KING_STEPS) {
          const to = from + step;
          if (!onBoard(to)) continue;
          const target = b[to];
          if (target === EMPTY) {
            if (!noisy) add(from, to, piece, EMPTY, 0);
          } else if (colorOf(target) === them) {
            add(from, to, piece, target, FLAG_CAPTURE);
          }
        }
        continue;
      }

      const directions = type === BISHOP ? DIAGONALS : type === ROOK ? LINES : KING_STEPS;
      for (const step of directions) {
        for (let to = from + step; onBoard(to); to += step) {
          const target = b[to];
          if (target === EMPTY) {
            if (!noisy) add(from, to, piece, EMPTY, 0);
            continue;
          }
          if (colorOf(target) === them) add(from, to, piece, target, FLAG_CAPTURE);
          break;
        }
      }
    }

    if (!noisy) this.addCastling(moves);
    return moves;
  }

  private addCastling(moves: Move[]) {
    const us = this.turn;
    const them = opposite(us);
    const king = us | KING;
    const [home, kingside, queenside] = us === WHITE ? [E1, CASTLE_WK, CASTLE_WQ] : [E8, CASTLE_BK, CASTLE_BQ];
    if (!(this.castling & (kingside | queenside)) || this.isAttacked(home, them)) return;
    const b = this.board;
    if (
      this.castling & kingside &&
      b[home + 1] === EMPTY &&
      b[home + 2] === EMPTY &&
      !this.isAttacked(home + 1, them) &&
      !this.isAttacked(home + 2, them)
    ) {
      moves.push({ from: home, to: home + 2, piece: king, captured: EMPTY, promotion: 0, flags: FLAG_KINGSIDE });
    }
    if (
      this.castling & queenside &&
      b[home - 1] === EMPTY &&
      b[home - 2] === EMPTY &&
      b[home - 3] === EMPTY &&
      !this.isAttacked(home - 1, them) &&
      !this.isAttacked(home - 2, them)
    ) {
      moves.push({ from: home, to: home - 2, piece: king, captured: EMPTY, promotion: 0, flags: FLAG_QUEENSIDE });
    }
  }

  /** Legal moves: a pseudo-legal move is tried and kept if the own king is not attacked afterwards. */
  legalMoves(noisy = false): Move[] {
    const result: Move[] = [];
    const us = this.turn;
    for (const move of this.pseudoLegalMoves(noisy)) {
      this.make(move);
      if (!this.isAttacked(this.kings[us >> 3], opposite(us))) result.push(move);
      this.unmake();
    }
    return result;
  }

  legalMovesFrom(from: Square): Move[] {
    return this.legalMoves().filter((m) => m.from === from);
  }

  hasLegalMove(): boolean {
    const us = this.turn;
    for (const move of this.pseudoLegalMoves()) {
      this.make(move);
      const legal = !this.isAttacked(this.kings[us >> 3], opposite(us));
      this.unmake();
      if (legal) return true;
    }
    return false;
  }

  private toggle(piece: number, sq: Square) {
    const key = pieceKey(piece, sq);
    this.hashLo ^= PIECE_LO[key];
    this.hashHi ^= PIECE_HI[key];
  }

  /** The en-passant square counts for the hash only when a pawn could actually take: as FIDE defines "same position". */
  private epHashFile(): number {
    if (this.ep === -1) return -1;
    const pawn = this.turn | PAWN;
    const behind = this.turn === WHITE ? -16 : 16;
    const left = this.ep + behind - 1;
    const right = this.ep + behind + 1;
    const can = (onBoard(left) && this.board[left] === pawn) || (onBoard(right) && this.board[right] === pawn);
    return can ? fileOf(this.ep) : -1;
  }

  private toggleEp() {
    const file = this.epHashFile();
    if (file === -1) return;
    this.hashLo ^= EP_LO[file];
    this.hashHi ^= EP_HI[file];
  }

  private rehash() {
    this.hashLo = 0;
    this.hashHi = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (onBoard(sq) && this.board[sq] !== EMPTY) this.toggle(this.board[sq], sq);
    }
    this.hashLo ^= CASTLING_LO[this.castling];
    this.hashHi ^= CASTLING_HI[this.castling];
    this.toggleEp();
    if (this.turn === BLACK) {
      this.hashLo ^= SIDE_LO;
      this.hashHi ^= SIDE_HI;
    }
  }

  make(move: Move): void {
    const b = this.board;
    const us = this.turn;
    this.undo.push({
      move,
      castling: this.castling,
      ep: this.ep,
      halfmove: this.halfmove,
      hashLo: this.hashLo,
      hashHi: this.hashHi,
    });

    this.toggleEp();
    this.hashLo ^= CASTLING_LO[this.castling];
    this.hashHi ^= CASTLING_HI[this.castling];

    const { from, to, piece, captured, flags } = move;
    if (flags & FLAG_EN_PASSANT) {
      const taken = to + (us === WHITE ? -16 : 16);
      b[taken] = EMPTY;
      this.toggle(captured, taken);
    } else if (captured !== EMPTY) {
      this.toggle(captured, to);
    }

    const placed = move.promotion ? us | move.promotion : piece;
    b[from] = EMPTY;
    b[to] = placed;
    this.toggle(piece, from);
    this.toggle(placed, to);

    if (flags & (FLAG_KINGSIDE | FLAG_QUEENSIDE)) {
      const [rookFrom, rookTo] = flags & FLAG_KINGSIDE ? [from + 3, from + 1] : [from - 4, from - 1];
      const rook = b[rookFrom];
      b[rookFrom] = EMPTY;
      b[rookTo] = rook;
      this.toggle(rook, rookFrom);
      this.toggle(rook, rookTo);
    }
    if (typeOf(piece) === KING) this.kings[us >> 3] = to;

    this.castling &= KEEP_RIGHTS[from] & KEEP_RIGHTS[to];
    this.ep = flags & FLAG_DOUBLE_PUSH ? (from + to) >> 1 : -1;
    this.halfmove = typeOf(piece) === PAWN || captured !== EMPTY ? 0 : this.halfmove + 1;
    if (us === BLACK) this.fullmove++;
    this.turn = opposite(us);

    this.hashLo ^= CASTLING_LO[this.castling] ^ SIDE_LO;
    this.hashHi ^= CASTLING_HI[this.castling] ^ SIDE_HI;
    this.toggleEp();
  }

  unmake(): void {
    const last = this.undo.pop();
    if (!last) throw new Error('Nothing to unmake');
    const { move } = last;
    const b = this.board;
    this.turn = opposite(this.turn);
    const us = this.turn;
    if (us === BLACK) this.fullmove--;

    b[move.from] = move.piece;
    b[move.to] = EMPTY;
    if (move.flags & FLAG_EN_PASSANT) b[move.to + (us === WHITE ? -16 : 16)] = move.captured;
    else b[move.to] = move.captured;

    if (move.flags & (FLAG_KINGSIDE | FLAG_QUEENSIDE)) {
      const [rookFrom, rookTo] =
        move.flags & FLAG_KINGSIDE ? [move.from + 3, move.from + 1] : [move.from - 4, move.from - 1];
      b[rookFrom] = b[rookTo];
      b[rookTo] = EMPTY;
    }
    if (typeOf(move.piece) === KING) this.kings[us >> 3] = move.from;

    this.castling = last.castling;
    this.ep = last.ep;
    this.halfmove = last.halfmove;
    this.hashLo = last.hashLo;
    this.hashHi = last.hashHi;
  }

  /** A null move for the engine's null-move pruning: the side to move passes. */
  makeNull(): void {
    this.undo.push({
      move: NULL_MOVE,
      castling: this.castling,
      ep: this.ep,
      halfmove: this.halfmove,
      hashLo: this.hashLo,
      hashHi: this.hashHi,
    });
    this.toggleEp();
    this.ep = -1;
    this.turn = opposite(this.turn);
    this.hashLo ^= SIDE_LO;
    this.hashHi ^= SIDE_HI;
  }

  unmakeNull(): void {
    const last = this.undo.pop()!;
    this.turn = opposite(this.turn);
    this.ep = last.ep;
    this.hashLo = last.hashLo;
    this.hashHi = last.hashHi;
  }

  /** How many times the current position occurred, this one included. Only positions since the last pawn move or capture can repeat. */
  repetitions(): number {
    let count = 1;
    const stop = Math.max(0, this.undo.length - this.halfmove);
    for (let i = this.undo.length - 2; i >= stop; i -= 2) {
      const u = this.undo[i];
      if (u.hashLo === this.hashLo && u.hashHi === this.hashHi) count++;
    }
    return count;
  }

  /** Neither side can mate with any sequence of legal moves: bare kings, a single minor piece, bishops all on one colour. */
  insufficientMaterial(): boolean {
    const minors: number[] = [];
    let bishopsOn = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (!onBoard(sq)) continue;
      const type = typeOf(this.board[sq]);
      if (type === EMPTY || type === KING) continue;
      if (type === PAWN || type === ROOK || type === QUEEN) return false;
      minors.push(type);
      if (type === BISHOP) bishopsOn |= 1 << ((fileOf(sq) + rankOf(sq)) % 2);
    }
    if (minors.length <= 1) return true;
    return minors.every((t) => t === BISHOP) && bishopsOn !== 3;
  }

  /**
   * The game is over in this position, or null. Threefold repetition and the fifty-move rule are applied
   * automatically rather than on a claim: in a casual game nobody wants to argue with the clock running.
   */
  outcome(): Outcome | null {
    if (!this.hasLegalMove()) {
      return this.inCheck() ? { kind: 'checkmate', winner: opposite(this.turn) } : { kind: 'stalemate' };
    }
    if (this.insufficientMaterial()) return { kind: 'insufficient-material' };
    if (this.halfmove >= 100) return { kind: 'fifty-moves' };
    if (this.repetitions() >= 3) return { kind: 'repetition' };
    return null;
  }

  /** Moves made on this object since it was created: used by clones and by the game to replay. */
  get plies(): number {
    return this.undo.length;
  }
}

const NULL_MOVE: Move = { from: 0, to: 0, piece: EMPTY, captured: EMPTY, promotion: 0, flags: 0 };

export const isCapture = (m: Move) => (m.flags & FLAG_CAPTURE) !== 0;
export const isCastle = (m: Move) => (m.flags & (FLAG_KINGSIDE | FLAG_QUEENSIDE)) !== 0;
export const sameMove = (a: Move, b: Move) => a.from === b.from && a.to === b.to && a.promotion === b.promotion;
