import { winChance } from '@/game/review';
import styles from './EvalBar.module.css';

/** How the engine sees it, from white's side: the white part grows with white's chances. */
export function EvalBar({ score, label, flipped }: { score: number | null; label: string; flipped: boolean }) {
  const white = score === null ? 0.5 : winChance(score);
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
