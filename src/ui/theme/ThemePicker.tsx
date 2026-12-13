import type { CSSProperties } from 'react';
import { BLACK, KNIGHT, PAWN, WHITE } from '@/chess';
import { PieceShape } from '@/ui/piece';
import { useBoardTheme } from './ThemeProvider';
import { BOARD_THEMES, type BoardThemeId } from './themes';
import styles from './ThemePicker.module.css';

/** Knight and pawn of both colours on light and dark squares: enough to judge a set at a glance. */
function Swatch() {
  const cells = [
    { light: true, type: KNIGHT, color: BLACK },
    { light: false, type: KNIGHT, color: WHITE },
    { light: false, type: PAWN, color: BLACK },
    { light: true, type: PAWN, color: WHITE },
  ];
  return (
    <span className={styles.swatch} aria-hidden>
      {cells.map((c, i) => (
        <span
          key={i}
          className={c.light ? styles.light : styles.dark}
          style={{ '--col': i % 2, '--row': i >> 1 } as CSSProperties}
        >
          <svg viewBox="0 0 45 45">
            <PieceShape type={c.type} color={c.color} />
          </svg>
        </span>
      ))}
    </span>
  );
}

export function ThemePicker({ onPicked }: { onPicked?: (id: BoardThemeId) => void }) {
  const { theme, setTheme } = useBoardTheme();
  return (
    <div className={styles.list} role="radiogroup" aria-label="Оформление доски">
      {BOARD_THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          role="radio"
          aria-checked={theme === t.id}
          data-board-theme={t.id}
          className={styles.row}
          onClick={() => {
            setTheme(t.id);
            onPicked?.(t.id);
          }}
        >
          <span className={styles.text}>
            <strong>{t.name}</strong>
            <small>{t.note}</small>
          </span>
          <Swatch />
        </button>
      ))}
    </div>
  );
}
