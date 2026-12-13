import { useEffect, type CSSProperties } from 'react';
import { BISHOP, KNIGHT, QUEEN, ROOK, type Color } from '@/chess';
import { Piece, pieceName } from '@/ui/piece';
import styles from './Board.module.css';

const ORDER = [QUEEN, KNIGHT, ROOK, BISHOP];

/** A column of four pieces over the promotion square, as on a real board you reach for the box. */
export function PromotionPicker({
  color,
  style,
  onPick,
  onCancel,
}: {
  color: Color;
  style: CSSProperties;
  onPick: (type: number) => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const close = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [onCancel]);

  return (
    <div className={styles.promotionShade} onPointerDown={(e) => (e.stopPropagation(), onCancel())}>
      <div
        className={styles.promotion}
        style={style}
        role="dialog"
        aria-label="Превращение пешки"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {ORDER.map((type, i) => (
          <button
            key={type}
            type="button"
            autoFocus={i === 0}
            onClick={() => onPick(type)}
            aria-label={pieceName(type, color)}
          >
            <Piece type={type} color={color} size="100%" />
          </button>
        ))}
      </div>
    </div>
  );
}
