import {
  BISHOP,
  colorOf,
  EMPTY,
  fileOf,
  KNIGHT,
  onBoard,
  PAWN,
  QUEEN,
  rankOf,
  ROOK,
  typeOf,
  WHITE,
  type Position,
} from '@/chess';

/**
 * Static evaluation in centipawns from the side to move's point of view.
 * Tapered: every term has a middlegame and an endgame value, mixed by how much material is left,
 * so the king hides in the middlegame and walks to the centre in the endgame without a switch.
 */

export const VALUE_MG = [0, 100, 320, 335, 480, 960, 0];
export const VALUE_EG = [0, 125, 290, 315, 520, 960, 0];
const PHASE = [0, 0, 1, 1, 2, 4, 0];
const TOTAL_PHASE = 24;

// Piece-square tables are written as seen from white, rank 8 at the top, and flipped for black.
// prettier-ignore
const PAWN_MG = [
    0,   0,   0,   0,   0,   0,   0,   0,
   60,  70,  60,  70,  70,  60,  70,  60,
   10,  15,  25,  35,  35,  25,  15,  10,
    0,   5,  10,  28,  28,  10,   5,   0,
   -5,   0,   5,  22,  22,   0,   0,  -5,
   -5,  -5,  -2,   0,   0,  -8,  -2,  -5,
   -5,   5,   5, -22, -22,  10,  10,  -5,
    0,   0,   0,   0,   0,   0,   0,   0,
];
// prettier-ignore
const PAWN_EG = [
    0,   0,   0,   0,   0,   0,   0,   0,
   90,  90,  85,  80,  80,  85,  90,  90,
   55,  55,  45,  40,  40,  45,  55,  55,
   30,  25,  20,  15,  15,  20,  25,  30,
   15,  12,   8,   5,   5,   8,  12,  15,
    5,   5,   0,   0,   0,   0,   5,   5,
    5,   5,   5,   5,   5,   5,   5,   5,
    0,   0,   0,   0,   0,   0,   0,   0,
];
// prettier-ignore
const KNIGHT_T = [
  -50, -35, -25, -25, -25, -25, -35, -50,
  -35, -15,   0,   5,   5,   0, -15, -35,
  -25,   5,  12,  18,  18,  12,   5, -25,
  -25,   5,  18,  24,  24,  18,   5, -25,
  -25,   0,  15,  22,  22,  15,   0, -25,
  -25,   5,  10,  15,  15,  10,   5, -25,
  -35, -15,   0,   5,   5,   0, -15, -35,
  -50, -30, -25, -25, -25, -25, -30, -50,
];
// prettier-ignore
const BISHOP_T = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10,   0,   0,   0,   0,   0,   0, -10,
  -10,   0,   5,  10,  10,   5,   0, -10,
  -10,   5,   5,  12,  12,   5,   5, -10,
  -10,   0,  12,  12,  12,  12,   0, -10,
  -10,  10,  10,  10,  10,  10,  10, -10,
  -10,  12,   0,   0,   0,   0,  12, -10,
  -20, -10, -12, -10, -10, -12, -10, -20,
];
// prettier-ignore
const ROOK_T = [
    0,   0,   0,   5,   5,   0,   0,   0,
   10,  15,  15,  15,  15,  15,  15,  10,
   -5,   0,   0,   0,   0,   0,   0,  -5,
   -5,   0,   0,   0,   0,   0,   0,  -5,
   -5,   0,   0,   0,   0,   0,   0,  -5,
   -5,   0,   0,   0,   0,   0,   0,  -5,
   -5,   0,   0,   0,   0,   0,   0,  -5,
   -5,  -3,   2,   8,   8,   5,  -3,  -5,
];
// prettier-ignore
const QUEEN_T = [
  -20, -10, -10,  -5,  -5, -10, -10, -20,
  -10,   0,   0,   0,   0,   0,   0, -10,
  -10,   0,   5,   5,   5,   5,   0, -10,
   -5,   0,   5,   5,   5,   5,   0,  -5,
   -5,   0,   5,   5,   5,   5,   0,  -5,
  -10,   2,   5,   5,   5,   5,   0, -10,
  -10,   0,   2,   0,   0,   0,   0, -10,
  -20, -10, -10,  -2,  -5, -10, -10, -20,
];
// prettier-ignore
const KING_MG = [
  -40, -50, -50, -60, -60, -50, -50, -40,
  -40, -50, -50, -60, -60, -50, -50, -40,
  -40, -50, -50, -60, -60, -50, -50, -40,
  -40, -50, -50, -60, -60, -50, -50, -40,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
   10,  10, -10, -25, -25, -15,  10,  10,
   15,  30,  15, -10,   0,  -5,  35,  20,
];
// prettier-ignore
const KING_EG = [
  -50, -35, -25, -20, -20, -25, -35, -50,
  -30, -15,  -5,   0,   0,  -5, -15, -30,
  -25,  -5,  15,  25,  25,  15,  -5, -25,
  -25,  -5,  25,  35,  35,  25,  -5, -25,
  -25,  -5,  25,  35,  35,  25,  -5, -25,
  -25,  -5,  15,  25,  25,  15,  -5, -25,
  -30, -25,   0,   0,   0,   0, -25, -30,
  -50, -35, -30, -30, -30, -30, -35, -50,
];

const TABLE_MG = [[], PAWN_MG, KNIGHT_T, BISHOP_T, ROOK_T, QUEEN_T, KING_MG];
const TABLE_EG = [[], PAWN_EG, KNIGHT_T, BISHOP_T, ROOK_T, QUEEN_T, KING_EG];

/** Index into a table written rank 8 first: white reads it mirrored vertically, black as written. */
const tableIndex = (sq: number, color: number) =>
  color === WHITE ? (7 - rankOf(sq)) * 8 + fileOf(sq) : rankOf(sq) * 8 + fileOf(sq);

const PASSED_BONUS_MG = [0, 5, 10, 15, 25, 40, 60, 0];
const PASSED_BONUS_EG = [0, 10, 20, 35, 55, 85, 120, 0];

/** Pawn files and the most advanced pawn on each, per colour: enough for doubled, isolated and passed pawns. */
function pawnStructure(pos: Position) {
  const count = [new Int8Array(8), new Int8Array(8)];
  // for white the lowest rank of a black pawn per file, for passed-pawn checks; and vice versa
  const lowest = [new Int8Array(8).fill(8), new Int8Array(8).fill(8)];
  const highest = [new Int8Array(8).fill(-1), new Int8Array(8).fill(-1)];
  for (let sq = 0; sq < 128; sq++) {
    if (!onBoard(sq) || typeOf(pos.board[sq]) !== PAWN) continue;
    const side = colorOf(pos.board[sq]) >> 3;
    const file = fileOf(sq);
    const rank = rankOf(sq);
    count[side][file]++;
    if (rank < lowest[side][file]) lowest[side][file] = rank;
    if (rank > highest[side][file]) highest[side][file] = rank;
  }
  return { count, lowest, highest };
}

export function evaluate(pos: Position): number {
  let mg = 0;
  let eg = 0;
  let phase = 0;
  const bishops = [0, 0];
  const { count, lowest, highest } = pawnStructure(pos);

  for (let sq = 0; sq < 128; sq++) {
    if (!onBoard(sq)) {
      sq += 7;
      continue;
    }
    const piece = pos.board[sq];
    if (piece === EMPTY) continue;
    const type = typeOf(piece);
    const color = colorOf(piece);
    const sign = color === WHITE ? 1 : -1;
    const side = color >> 3;
    const i = tableIndex(sq, color);

    mg += sign * (VALUE_MG[type] + TABLE_MG[type][i]);
    eg += sign * (VALUE_EG[type] + TABLE_EG[type][i]);
    phase += PHASE[type];

    const file = fileOf(sq);
    const rank = rankOf(sq);
    if (type === BISHOP) bishops[side]++;

    if (type === PAWN) {
      // passed: no enemy pawn ahead on this or the neighbouring files
      const them = 1 - side;
      let passed = true;
      for (let f = Math.max(0, file - 1); f <= Math.min(7, file + 1) && passed; f++) {
        if (count[them][f] === 0) continue;
        passed = color === WHITE ? highest[them][f] <= rank : lowest[them][f] >= rank;
      }
      if (passed) {
        const advance = color === WHITE ? rank : 7 - rank;
        mg += sign * PASSED_BONUS_MG[advance];
        eg += sign * PASSED_BONUS_EG[advance];
      }
      const isolated = (file === 0 || count[side][file - 1] === 0) && (file === 7 || count[side][file + 1] === 0);
      if (isolated) {
        mg -= sign * 12;
        eg -= sign * 15;
      }
    }

    if (type === ROOK) {
      const own = count[side][file];
      const enemy = count[1 - side][file];
      if (own === 0) {
        const bonus = enemy === 0 ? 25 : 12;
        mg += sign * bonus;
        eg += sign * (bonus >> 1);
      }
    }
  }

  // doubled pawns: each extra pawn on a file
  for (let f = 0; f < 8; f++) {
    for (let side = 0; side < 2; side++) {
      if (count[side][f] > 1) {
        const sign = side === 0 ? 1 : -1;
        mg -= sign * 10 * (count[side][f] - 1);
        eg -= sign * 20 * (count[side][f] - 1);
      }
    }
  }
  if (bishops[0] >= 2) {
    mg += 30;
    eg += 45;
  }
  if (bishops[1] >= 2) {
    mg -= 30;
    eg -= 45;
  }

  const p = Math.min(phase, TOTAL_PHASE);
  const score = Math.round((mg * p + eg * (TOTAL_PHASE - p)) / TOTAL_PHASE);
  const tempo = 10;
  return (pos.turn === WHITE ? score : -score) + tempo;
}

/** Has the side to move anything but pawns? Null-move pruning is unsafe in pawn endings (zugzwang). */
export function hasPieces(pos: Position): boolean {
  for (let sq = 0; sq < 128; sq++) {
    if (!onBoard(sq)) continue;
    const piece = pos.board[sq];
    if (piece === EMPTY || colorOf(piece) !== pos.turn) continue;
    const type = typeOf(piece);
    if (type === KNIGHT || type === BISHOP || type === ROOK || type === QUEEN) return true;
  }
  return false;
}
