import { fileOf, KING, PAWN, parseSquare, rankOf, squareName, TYPE_LETTER, typeOf } from './board';
import { FLAG_CAPTURE, FLAG_KINGSIDE, FLAG_QUEENSIDE, type Move, type Position } from './position';

/**
 * Standard algebraic notation, as in every book and PGN file: Nf3, exd5, O-O, e8=Q+, Rad1#.
 * A piece letter is added to the file or rank only when another piece of the same kind can reach the square.
 */
export function toSan(pos: Position, move: Move, legal: Move[] = pos.legalMoves(), withSuffix = true): string {
  let san: string;
  if (move.flags & FLAG_KINGSIDE) {
    san = 'O-O';
  } else if (move.flags & FLAG_QUEENSIDE) {
    san = 'O-O-O';
  } else {
    const type = typeOf(move.piece);
    const capture = (move.flags & FLAG_CAPTURE) !== 0;
    if (type === PAWN) {
      san = (capture ? 'abcdefgh'[fileOf(move.from)] + 'x' : '') + squareName(move.to);
      if (move.promotion) san += '=' + TYPE_LETTER[move.promotion];
    } else {
      san = TYPE_LETTER[type];
      if (type !== KING) san += disambiguation(move, legal);
      san += (capture ? 'x' : '') + squareName(move.to);
    }
  }
  if (!withSuffix) return san;
  pos.make(move);
  if (pos.inCheck()) san += pos.hasLegalMove() ? '+' : '#';
  pos.unmake();
  return san;
}

function disambiguation(move: Move, legal: Move[]): string {
  const rivals = legal.filter((m) => m.piece === move.piece && m.to === move.to && m.from !== move.from);
  if (rivals.length === 0) return '';
  const square = squareName(move.from);
  if (!rivals.some((m) => fileOf(m.from) === fileOf(move.from))) return square[0];
  if (!rivals.some((m) => rankOf(m.from) === rankOf(move.from))) return square[1];
  return square;
}

/** Removes what SAN may carry around the move itself: check marks, annotations, "0-0" with zeros, "e.p.". */
function normalise(text: string): string {
  return text
    .trim()
    .replace(/[+#!?]+$/g, '')
    .replace(/e\.p\.$/, '')
    .replace(/^0-0-0$/, 'O-O-O')
    .replace(/^0-0$/, 'O-O');
}

/**
 * Finds the legal move a SAN string means. Also accepts what people type by hand: "e8Q" without "=",
 * long notation "Ng1-f3" and UCI "g1f3".
 */
export function fromSan(pos: Position, text: string): Move | null {
  const wanted = normalise(text);
  const legal = pos.legalMoves();
  for (const move of legal) {
    if (toSan(pos, move, legal, false) === wanted) return move;
  }
  const lax = wanted.replace(/^([a-h]x?[a-h]?[18])([QRBN])$/, '$1=$2');
  if (lax !== wanted) {
    for (const move of legal) if (toSan(pos, move, legal, false) === lax) return move;
  }
  const coordinates = /^[KQRBN]?([a-h][1-8])[-x]?([a-h][1-8])=?([qrbnQRBN])?$/.exec(wanted);
  if (coordinates) return fromUci(pos, coordinates[1] + coordinates[2] + (coordinates[3] ?? '').toLowerCase());
  return null;
}

/** UCI notation, the engines' language: e2e4, e7e8q. */
export function toUci(move: Move): string {
  return (
    squareName(move.from) + squareName(move.to) + (move.promotion ? TYPE_LETTER[move.promotion].toLowerCase() : '')
  );
}

export function fromUci(pos: Position, uci: string): Move | null {
  const from = parseSquare(uci.slice(0, 2));
  const to = parseSquare(uci.slice(2, 4));
  if (from === null || to === null) return null;
  const promotion = ' pnbrqk'.indexOf(uci[4] ?? ' ');
  return (
    pos.legalMoves().find((m) => m.from === from && m.to === to && (m.promotion || 0) === Math.max(promotion, 0)) ??
    null
  );
}
