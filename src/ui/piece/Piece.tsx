import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK, WHITE, type Color } from '@/chess';

/**
 * The house piece set, drawn for this board: turned-wood silhouettes on a common plinth,
 * so the six shapes read apart at 30 px and still look like one set at 90.
 * One path per piece; black pieces reuse it with light detail lines on dark fill.
 * Fill and lines come from CSS variables, so a board theme can turn the same set into wood or glass.
 */
const PLINTH = 'M11.5 33.5h22a1.6 1.6 0 0 1 1.6 1.6v3.4H9.9v-3.4a1.6 1.6 0 0 1 1.6-1.6z';

const BODY: Record<number, string> = {
  [PAWN]:
    'M22.5 9.2a5.1 5.1 0 0 1 3.3 9c2.6 1.4 4.2 3.6 4.5 6.3h-2.7l1.9 9h-14l1.9-9h-2.7c.3-2.7 1.9-4.9 4.5-6.3a5.1 5.1 0 0 1 3.3-9z',
  [ROOK]: 'M12.5 8.5h4v3.2h3.4V8.5h5.2v3.2h3.4V8.5h4V15l-3.3 2.6v11.6l2.6 4.3H13.2l2.6-4.3V17.6L12.5 15z',
  [KNIGHT]:
    'M14.2 33.5c.6-4.4 3-7.6 6.4-10.6l-3.4 1.2c-1.8.7-4.2 1-5.4 0-1-.9-.9-2.4.1-3.4l5.6-6.6c2-2.4 4.4-3.8 6.9-4.5l1.9-3.8 2 3.9c4 1.9 5.9 6.6 5.4 12.4-.4 4-1.2 7.8-1.9 11.4z',
  [BISHOP]:
    'M22.5 4.6a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6zm0 5.6c4.8 3.1 7.3 7.6 6.3 11.7-.5 2.1-2 3.6-3.7 4.3l1.7 7.3h-8.6l1.7-7.3c-1.7-.7-3.2-2.2-3.7-4.3-1-4.1 1.5-8.6 6.3-11.7z',
  [QUEEN]: 'M9.5 15.2l4.8 12.6-.9 5.7h18.2l-.9-5.7 4.8-12.6-6.6 6.2-2.2-10.6-4.7 9.6-4.7-9.6-2.2 10.6z',
  [KING]:
    'M21.2 3.8h2.6v3h3v2.6h-3v3.3h-2.6V9.4h-3V6.8h3zm1.3 10.7c5.9 0 10.6 2.7 10.6 6.9 0 3.2-2.3 5.6-4.7 6.9l.9 5.2H15.7l.9-5.2c-2.4-1.3-4.7-3.7-4.7-6.9 0-4.2 4.7-6.9 10.6-6.9z',
};

const CROWN = [
  [9.5, 13.4],
  [15.6, 9.4],
  [22.5, 8],
  [29.4, 9.4],
  [35.5, 13.4],
];

/** Small details drawn on top: crown balls, the bishop's cut, the knight's eye and mane, collars. */
function Details({ type }: { type: number }) {
  switch (type) {
    case PAWN:
      return <path d="M18.6 24.5h7.8" />;
    case ROOK:
      return <path d="M15.8 17.6h13.4M15.8 29.2h13.4" />;
    case KNIGHT:
      return (
        <>
          <circle cx="21.2" cy="13.6" r="1" className="fill" />
          <path d="M28.8 11.6c1.9 3.6 2.4 8.6 1.5 14" />
        </>
      );
    case BISHOP:
      return <path d="M24.9 14.2l-3.4 5.2M18.6 26.2h7.8" />;
    case QUEEN:
      return (
        <>
          <path d="M14.3 27.8h16.4" />
        </>
      );
    case KING:
      return <path d="M16.6 28.3h11.8M22.5 14.5v5" />;
    default:
      return null;
  }
}

export function PieceShape({ type, color }: { type: number; color: Color }) {
  const light = color === WHITE;
  return (
    <g
      className={light ? 'piece-light' : 'piece-dark'}
      // Board themes repaint the set through these variables (boxwood, silver, smoked glass);
      // the fallbacks are the house colours.
      style={{
        fill: light ? 'var(--piece-light-fill, var(--piece-light))' : 'var(--piece-dark-fill, var(--piece-dark))',
        stroke: 'var(--piece-stroke, var(--piece-line))',
      }}
      strokeWidth="1.4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={PLINTH} />
      <path d={BODY[type]} />
      {type === QUEEN && CROWN.map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="2" />)}
      <g
        style={{
          fill: 'none',
          stroke: light
            ? 'var(--piece-detail-light, var(--piece-line))'
            : 'var(--piece-detail-dark, var(--piece-light))',
        }}
        strokeWidth="1.1"
        opacity={light ? 0.9 : 0.75}
      >
        <Details type={type} />
      </g>
    </g>
  );
}

const NAMES: Record<number, [string, string]> = {
  [PAWN]: ['белая пешка', 'чёрная пешка'],
  [KNIGHT]: ['белый конь', 'чёрный конь'],
  [BISHOP]: ['белый слон', 'чёрный слон'],
  [ROOK]: ['белая ладья', 'чёрная ладья'],
  [QUEEN]: ['белый ферзь', 'чёрный ферзь'],
  [KING]: ['белый король', 'чёрный король'],
};

export const pieceName = (type: number, color: Color) => NAMES[type][color === WHITE ? 0 : 1];

/** A standalone piece, for the promotion picker, captured material and notation. */
export function Piece({
  type,
  color,
  size = 45,
  title,
}: {
  type: number;
  color: Color;
  size?: number | string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 45 45"
      width={size}
      height={size}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={!title}
    >
      <PieceShape type={type} color={color} />
    </svg>
  );
}
