import { useEffect, useRef } from 'react';
import { BISHOP, KING, KNIGHT, QUEEN, ROOK, WHITE, type Color } from '@/chess';
import { Piece } from '@/ui/piece';
import styles from './Scoresheet.module.css';

const FIGURE: Record<string, number> = { K: KING, Q: QUEEN, R: ROOK, B: BISHOP, N: KNIGHT };

/**
 * Figurine notation: "Nf3" is written with a small knight, so it reads the same in any language.
 * As in printed books, the figure is always the outlined one: the move number already says whose move it is.
 */
export function Figurine({ san }: { san: string }) {
  const color = WHITE;
  const type = FIGURE[san[0]];
  const promo = san.match(/=([QRBN])/);
  if (!type && !promo) return <>{san}</>;
  const rest = type ? san.slice(1) : san;
  const [before, after] = promo ? rest.split(promo[0]) : [rest, ''];
  return (
    <>
      {type && <Piece type={type} color={color} size="1.15em" />}
      {before}
      {promo && <>={<Piece type={FIGURE[promo[1]]} color={color} size="1.15em" />}</>}
      {after}
    </>
  );
}

export interface ScoresheetProps {
  sans: string[];
  /** Which side made the first move: games from the editor may start with black. */
  firstColor: Color;
  /** The first move number, from the start position's FEN. */
  firstNumber?: number;
  /** The ply shown on the board: 0 is the start position. */
  current: number;
  onSelect: (ply: number) => void;
  result?: string | null;
  footnote?: string;
  /** Annotation for each move, as a review gives: "??", "?", "?!". */
  marks?: (string | null)[];
  /** Thinking time per move in ms, shown on hover. */
  times?: number[];
}

/** The move list, laid out like the paper form players fill in at a tournament. */
export function Scoresheet({
  sans,
  firstColor,
  firstNumber = 1,
  current,
  onSelect,
  result,
  footnote,
  marks,
  times,
}: ScoresheetProps) {
  const list = useRef<HTMLOListElement>(null);
  const offset = firstColor === 0 ? 0 : 1;
  const rows = Math.ceil((sans.length + offset) / 2);

  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [current, sans.length]);

  const cell = (ply: number) => {
    // ply is 1-based: the position after this move
    if (ply < 1 || ply > sans.length) return <span className={styles.empty} />;
    return (
      <button
        type="button"
        className={styles.move}
        aria-current={ply === current}
        title={
          times ? `${(times[ply - 1] / 1000).toLocaleString('ru', { maximumFractionDigits: 1 })} с на ход` : undefined
        }
        onClick={() => onSelect(ply)}
      >
        <Figurine san={sans[ply - 1]} />
        {marks?.[ply - 1] && (
          <span className={styles.mark} data-mark={marks[ply - 1]}>
            {marks[ply - 1]}
          </span>
        )}
      </button>
    );
  };

  return (
    <section className={styles.sheet} aria-label="Запись партии">
      <header className={styles.head}>
        <span>№</span>
        <span>Белые</span>
        <span>Чёрные</span>
      </header>
      <ol ref={list} className={styles.rows}>
        {Array.from({ length: Math.max(rows, 1) }, (_, r) => (
          <li key={r} className={styles.row}>
            <span className={styles.number}>{firstNumber + r}</span>
            {cell(r * 2 + 1 - offset)}
            {cell(r * 2 + 2 - offset)}
          </li>
        ))}
      </ol>
      {(result || footnote) && (
        <footer className={styles.foot}>
          {result && <strong>{result.replace('1/2', '½').replace('1/2', '½')}</strong>}
          {footnote && <span>{footnote}</span>}
        </footer>
      )}
    </section>
  );
}
