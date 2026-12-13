import { MATE } from '@/engine/search';
import styles from './EvalBar.module.css';

/**
 * How the engine sees it, from white's side: the white part grows with white's advantage.
 * Centipawns go through a logistic curve, so +1 is visible and +8 does not push the bar off the board.
 */
export function evalShare(score: number): number {
  if (Math.abs(score) > MATE - 1000) return score > 0 ? 1 : 0;
  return 1 / (1 + Math.exp(-score / 250));
}

export function EvalBar({ score, label, flipped }: { score: number | null; label: string; flipped: boolean }) {
  const white = score === null ? 0.5 : evalShare(score);
  return (
    <div
      className={`${styles.bar} ${flipped ? styles.flipped : ''}`}
      role="meter"
      aria-label="Оценка позиции"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white * 100)}
      aria-valuetext={label}
    >
      <div className={styles.white} style={{ flexBasis: `${white * 100}%` }} />
      <span className={`${styles.label} ${white >= 0.5 ? styles.onWhite : styles.onBlack}`}>{label}</span>
    </div>
  );
}
