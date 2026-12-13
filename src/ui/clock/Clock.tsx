import { formatClock } from './format';
import styles from './Clock.module.css';

/**
 * One face of a tournament clock. The hand goes round once a minute, and in the last minute the red flag
 * rises as it nears twelve, as on the mechanical clocks clubs still keep in a cupboard.
 */
export function Clock({ ms, running, low }: { ms: number; running: boolean; low: boolean }) {
  const lastMinute = ms < 60_000;
  const angle = ((60_000 - (ms % 60_000)) / 60_000) * 360;
  const flag = lastMinute ? Math.min(1, (60_000 - ms) / 60_000) : 0;
  return (
    <div className={`${styles.clock} ${running ? styles.running : ''} ${low ? styles.low : ''}`}>
      <svg className={styles.face} viewBox="0 0 40 40" aria-hidden>
        <circle cx="20" cy="20" r="18" className={styles.dial} />
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="20" y1="4" x2="20" y2={i % 3 === 0 ? 7.5 : 6} transform={`rotate(${i * 30} 20 20)`} />
        ))}
        <path
          className={styles.flag}
          d="M20 3.2l4.5 1.3-4.5 1.4z"
          transform={`rotate(${-38 + flag * 38} 20 6)`}
          opacity={lastMinute ? 1 : 0}
        />
        <line className={styles.hand} x1="20" y1="20" x2="20" y2="7" transform={`rotate(${angle} 20 20)`} />
        <circle cx="20" cy="20" r="1.6" className={styles.hub} />
      </svg>
      <time className={styles.time} aria-label={`Осталось ${formatClock(ms)}`}>
        {formatClock(ms)}
      </time>
    </div>
  );
}
