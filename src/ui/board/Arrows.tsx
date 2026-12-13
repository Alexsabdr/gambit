import { WHITE, type Color, type Square } from '@/chess';
import { cellOf } from './geometry';
import styles from './Board.module.css';

export interface Arrow {
  from: Square;
  to: Square;
  tone?: 'best' | 'threat' | 'hint' | 'mark';
}

/** Arrows over the board for the engine's best move or a hint; drawn in square units, 0..8. */
export function Arrows({
  arrows,
  circles = [],
  orientation,
}: {
  arrows: Arrow[];
  /** Squares the person has ringed with the right mouse button. */
  circles?: Square[];
  orientation: Color;
}) {
  if (arrows.length === 0 && circles.length === 0) return null;
  return (
    <svg className={styles.arrows} viewBox="0 0 8 8" aria-hidden>
      <defs>
        {(['best', 'threat', 'hint', 'mark'] as const).map((tone) => (
          <marker
            key={tone}
            id={`head-${tone}-${orientation === WHITE ? 'w' : 'b'}`}
            viewBox="0 0 10 10"
            refX="5"
            refY="5"
            markerWidth="3"
            markerHeight="3"
            orient="auto-start-reverse"
          >
            <path d="M0 0L10 5L0 10z" className={styles[tone]} />
          </marker>
        ))}
      </defs>
      {circles.map((sq) => {
        const { col, row } = cellOf(sq, orientation);
        return <circle key={`c${sq}`} cx={col + 0.5} cy={row + 0.5} r="0.44" className={styles.ring} />;
      })}
      {arrows.map(({ from, to, tone = 'best' }) => {
        const a = cellOf(from, orientation);
        const b = cellOf(to, orientation);
        const [x1, y1, x2, y2] = [a.col + 0.5, a.row + 0.5, b.col + 0.5, b.row + 0.5];
        const length = Math.hypot(x2 - x1, y2 - y1);
        // stop short of the centre so the head does not cover the piece
        const k = (length - 0.38) / length;
        return (
          <line
            key={`${from}-${to}-${tone}`}
            x1={x1}
            y1={y1}
            x2={x1 + (x2 - x1) * k}
            y2={y1 + (y2 - y1) * k}
            className={styles[tone]}
            markerEnd={`url(#head-${tone}-${orientation === WHITE ? 'w' : 'b'})`}
          />
        );
      })}
    </svg>
  );
}
