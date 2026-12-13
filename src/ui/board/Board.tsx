import { useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import {
  colorOf,
  EMPTY,
  fileOf,
  KING,
  QUEEN,
  Position,
  rankOf,
  SQUARES,
  squareName,
  typeOf,
  WHITE,
  type Color,
  type Move,
  type Square,
} from '@/chess';
import { pieceName, PieceShape } from '@/ui/piece';
import { Arrows, type Arrow } from './Arrows';
import { cellOf, squareAtCell, squareAtPoint } from './geometry';
import { PromotionPicker } from './PromotionPicker';
import styles from './Board.module.css';

export interface BoardProps {
  fen: string;
  orientation: Color;
  /** Moves the user may make now. Empty: the board only shows. */
  moves: Move[];
  lastMove?: { from: Square; to: Square } | null;
  arrows?: Arrow[];
  onMove?: (move: Move) => void;
  /**
   * Premoves: while the opponent thinks, the board takes one move ahead of time from these candidates
   * (pseudo-legal moves of the waiting side). It is checked for legality only when its turn comes.
   */
  premoves?: Move[];
  premove?: { from: Square; to: Square } | null;
  onPremove?: (move: Move | null) => void;
  /** Accessible name, e.g. "Доска, ход белых". */
  label?: string;
}

interface Drag {
  from: Square;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
  wasSelected: boolean;
}

const DRAG_THRESHOLD = 4;

/**
 * The board. Moves are made by dragging or by two clicks, or from the keyboard: arrows move the cursor,
 * Enter picks a piece and puts it down. It knows nothing of whose turn it is: it is given the legal moves.
 */
export function Board({
  fen,
  orientation,
  moves,
  lastMove,
  arrows = [],
  onMove,
  premoves = [],
  premove = null,
  onPremove,
  label,
}: BoardProps) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [promotion, setPromotion] = useState<Move[] | null>(null);
  const [cursor, setCursor] = useState<Square>(() => (orientation === WHITE ? 0x14 : 0x64));
  // A dropped piece is already where it belongs: animating it again from the start square would look like a jump.
  const [dropped, setDropped] = useState<string | null>(null);
  // The person's own marks, drawn with the right button: arrows between squares and rings on squares.
  const [marks, setMarks] = useState<{ arrows: Arrow[]; circles: Square[] }>({ arrows: [], circles: [] });
  const [markFrom, setMarkFrom] = useState<Square | null>(null);

  const position = useMemo(() => Position.fromFen(fen), [fen]);
  const board = position.board;
  const checkSquare = position.inCheck() ? position.kingSquare(position.turn) : null;

  // A new position makes the old selection meaningless.
  const [shownFen, setShownFen] = useState(fen);
  if (shownFen !== fen) {
    setShownFen(fen);
    setSelected(null);
    setPromotion(null);
    setMarks({ arrows: [], circles: [] });
  }

  // Without moves of its own the board offers premoves, if it was given any.
  const live = moves.length > 0;
  const usable = live ? moves : premoves;
  const movable = (sq: Square) => usable.some((m) => m.from === sq);
  const active = drag?.moved ? drag.from : selected;
  const targets = active === null ? [] : usable.filter((m) => m.from === active);
  const targetSquares = new Set(targets.map((m) => m.to));

  function tryMove(from: Square, to: Square, byDrop: boolean): boolean {
    const candidates = usable.filter((m) => m.from === from && m.to === to);
    if (candidates.length === 0) return false;
    if (!live) {
      // a premove promotes to a queen: there is no time to ask while the clock runs
      setSelected(null);
      setDropped(null);
      onPremove?.(candidates.find((m) => m.promotion === QUEEN) ?? candidates[0]);
      return true;
    }
    if (candidates.length > 1) {
      setPromotion(candidates);
      setSelected(null);
      if (byDrop) setDropped(`${from}-${to}`);
      return true;
    }
    setDropped(byDrop ? `${from}-${to}` : null);
    setSelected(null);
    onMove?.(candidates[0]);
    return true;
  }

  /** A click: pick up a piece, put it down, or switch to another piece. */
  function press(sq: Square) {
    if (selected !== null && selected !== sq && tryMove(selected, sq, false)) return;
    setSelected(selected === sq || !movable(sq) ? null : sq);
  }

  const squareOf = (e: PointerEvent<HTMLDivElement>): Square | null => {
    const sq = squareAtPoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), orientation);
    const target = Number((e.target as HTMLElement).closest<HTMLElement>('[data-square]')?.dataset.square ?? sq);
    return Number.isNaN(target) ? null : target;
  };

  /** Right button up: a ring if it stayed on one square, an arrow otherwise; drawing the same again erases it. */
  function finishMark(to: Square | null) {
    const from = markFrom;
    setMarkFrom(null);
    if (from === null || to === null) return;
    setMarks(({ arrows, circles }) => {
      if (from === to) {
        return { arrows, circles: circles.includes(to) ? circles.filter((c) => c !== to) : [...circles, to] };
      }
      const exists = arrows.some((a) => a.from === from && a.to === to);
      return {
        circles,
        arrows: exists
          ? arrows.filter((a) => !(a.from === from && a.to === to))
          : [...arrows, { from, to, tone: 'mark' }],
      };
    });
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button === 2) {
      setMarkFrom(squareOf(e));
      return;
    }
    if (e.button !== 0 || promotion) return;
    const target = squareOf(e);
    if (target === null) return;
    if (marks.arrows.length || marks.circles.length) setMarks({ arrows: [], circles: [] });
    setCursor(target);
    if (selected !== null && selected !== target && tryMove(selected, target, false)) return;
    if (!movable(target)) {
      setSelected(null);
      if (premove) onPremove?.(null);
      return;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    setDrag({
      from: target,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      moved: false,
      wasSelected: selected === target,
    });
    setSelected(target);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const moved = drag.moved || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > DRAG_THRESHOLD;
    setDrag({ ...drag, x: e.clientX - rect.left, y: e.clientY - rect.top, moved });
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (e.button === 2) {
      finishMark(squareOf(e));
      return;
    }
    if (!drag || e.pointerId !== drag.pointerId) return;
    setDrag(null);
    if (!drag.moved) {
      // a click on the already selected piece puts it back
      if (drag.wasSelected) setSelected(null);
      return;
    }
    const to = squareAtPoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), orientation);
    if (to === null || to === drag.from || !tryMove(drag.from, to, true)) setSelected(drag.from);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const { col, row } = cellOf(cursor, orientation);
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (step[e.key]) {
      e.preventDefault();
      const [dc, dr] = step[e.key];
      setCursor(squareAtCell(Math.min(7, Math.max(0, col + dc)), Math.min(7, Math.max(0, row + dr)), orientation));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      press(cursor);
    } else if (e.key === 'Escape') {
      setSelected(null);
    }
  }

  /** The picker covers four squares down from a promotion on the top edge, or up from the bottom edge. */
  const pickerPlace = (sq: Square): CSSProperties => {
    const { col, row } = cellOf(sq, orientation);
    return { left: `${col * 12.5}%`, top: `${(row === 0 ? 0 : row - 3) * 12.5}%` };
  };

  /** The moving piece, and the rook in castling, slide in from where they stood. */
  const arrival = (sq: Square): CSSProperties | undefined => {
    if (!lastMove || dropped === `${lastMove.from}-${lastMove.to}`) return undefined;
    let from: Square | null = null;
    if (sq === lastMove.to) from = lastMove.from;
    const castled = typeOf(board[lastMove.to]) === KING && Math.abs(fileOf(lastMove.to) - fileOf(lastMove.from)) === 2;
    if (castled) {
      const kingside = fileOf(lastMove.to) > fileOf(lastMove.from);
      const rookTo = lastMove.to + (kingside ? -1 : 1);
      if (sq === rookTo) from = lastMove.to + (kingside ? 1 : -2);
    }
    if (from === null) return undefined;
    const a = cellOf(from, orientation);
    const b = cellOf(sq, orientation);
    return { '--dx': `${(a.col - b.col) * 45}px`, '--dy': `${(a.row - b.row) * 45}px` } as CSSProperties;
  };

  const squareLabel = (sq: Square) => {
    const piece = board[sq];
    return piece === EMPTY ? squareName(sq) : `${squareName(sq)}, ${pieceName(typeOf(piece), colorOf(piece))}`;
  };

  return (
    <div
      className={`${styles.board} ${drag?.moved ? styles.dragging : ''}`}
      role="application"
      aria-label={label ?? 'Шахматная доска'}
      aria-roledescription="шахматная доска"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDrag(null)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={onKeyDown}
    >
      {SQUARES.map((sq) => {
        const { col, row } = cellOf(sq, orientation);
        const light = (fileOf(sq) + rankOf(sq)) % 2 === 1;
        const classes = [
          styles.square,
          light ? styles.light : styles.dark,
          lastMove && (sq === lastMove.from || sq === lastMove.to) ? styles.last : '',
          sq === active ? styles.selected : '',
          premove && (sq === premove.from || sq === premove.to) ? styles.premove : '',
          sq === checkSquare ? styles.check : '',
          targetSquares.has(sq) ? (board[sq] === EMPTY ? styles.hint : styles.capture) : '',
          sq === cursor ? styles.cursor : '',
        ];
        return (
          <div
            key={sq}
            data-square={sq}
            className={classes.join(' ')}
            style={{ gridColumn: col + 1, gridRow: row + 1, '--col': col, '--row': row } as CSSProperties}
            aria-label={squareLabel(sq)}
          >
            {row === 7 && <span className={styles.file}>{'abcdefgh'[fileOf(sq)]}</span>}
            {col === 0 && <span className={styles.rank}>{rankOf(sq) + 1}</span>}
          </div>
        );
      })}

      <svg className={styles.pieces} viewBox="0 0 360 360" aria-hidden>
        {SQUARES.filter((sq) => board[sq] !== EMPTY).map((sq) => {
          const piece = board[sq];
          const { col, row } = cellOf(sq, orientation);
          const animated = arrival(sq);
          return (
            <g key={animated ? `${sq}:${fen}` : sq} transform={`translate(${col * 45} ${row * 45})`}>
              <g
                className={`${animated ? styles.arrive : ''} ${drag?.moved && drag.from === sq ? styles.lifted : ''}`}
                style={animated}
              >
                <PieceShape type={typeOf(piece)} color={colorOf(piece)} />
              </g>
            </g>
          );
        })}
      </svg>

      <Arrows arrows={[...arrows, ...marks.arrows]} circles={marks.circles} orientation={orientation} />

      {drag?.moved && (
        <svg className={styles.floating} viewBox="0 0 45 45" style={{ left: drag.x, top: drag.y }} aria-hidden>
          <PieceShape type={typeOf(board[drag.from])} color={colorOf(board[drag.from])} />
        </svg>
      )}

      {promotion && (
        <PromotionPicker
          color={colorOf(promotion[0].piece)}
          style={pickerPlace(promotion[0].to)}
          onPick={(type) => {
            const move = promotion.find((m) => m.promotion === type)!;
            setPromotion(null);
            onMove?.(move);
          }}
          onCancel={() => {
            setPromotion(null);
            setDropped(null);
          }}
        />
      )}
    </div>
  );
}
