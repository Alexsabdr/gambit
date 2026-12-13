import { winChance, type Verdict } from '@/game/review';
import styles from './EvalGraph.module.css';

const W = 300;
const H = 72;

/**
 * The whole game in one picture: white's chances move by move, with mistakes marked.
 * A click jumps to the position, so the graph doubles as a map of the game.
 */
export function EvalGraph({
  scores,
  verdicts,
  current,
  onSelect,
}: {
  scores: number[];
  verdicts: Verdict[];
  current: number;
  onSelect: (ply: number) => void;
}) {
  if (scores.length < 2) return null;
  const step = W / (scores.length - 1);
  const y = (score: number) => H - winChance(score) * H;
  const points = scores.map((s, i) => `${(i * step).toFixed(1)},${y(s).toFixed(1)}`);
  const area = `M0,${H} L${points.join(' L')} L${W},${H} Z`;

  return (
    <svg
      className={styles.graph}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="График оценки по ходам"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onSelect(Math.round(((e.clientX - rect.left) / rect.width) * (scores.length - 1)));
      }}
    >
      <rect width={W} height={H} className={styles.black} />
      <path d={area} className={styles.white} />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} className={styles.middle} />
      <line x1={current * step} x2={current * step} y1="0" y2={H} className={styles.cursor} />
      {verdicts.map((v, i) =>
        v && v !== '?!' ? (
          <circle
            key={i}
            cx={(i + 1) * step}
            cy={y(scores[i + 1])}
            r={v === '??' ? 3.2 : 2.4}
            className={v === '??' ? styles.blunder : styles.mistake}
            vectorEffect="non-scaling-stroke"
          />
        ) : null,
      )}
    </svg>
  );
}
