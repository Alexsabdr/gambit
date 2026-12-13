import { useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import {
  BISHOP,
  BLACK,
  colorOf,
  KING,
  KNIGHT,
  makePiece,
  PAWN,
  pieceToChar,
  Position,
  QUEEN,
  ROOK,
  START_FEN,
  typeOf,
  WHITE,
  type Color,
} from '@/chess';
import { Piece, pieceName, PieceShape } from '@/ui/piece';
import styles from './Editor.module.css';

const TYPES = [KING, QUEEN, ROOK, BISHOP, KNIGHT, PAWN];
const EMPTY_FEN = '4k3/8/8/8/8/8/8/4K3 w - - 0 1';

interface Draft {
  /** 64 cells, a1 = 0, h8 = 63; 0 for empty. */
  cells: number[];
  turn: Color;
  castling: string;
}

function draftFrom(fen: string): Draft {
  const pos = Position.fromFen(fen);
  const cells = Array.from({ length: 64 }, (_, i) => pos.board[(i >> 3) * 16 + (i & 7)]);
  return { cells, turn: pos.turn, castling: fen.split(' ')[2].replace('-', '') };
}

function toFen({ cells, turn, castling }: Draft): string {
  const rows: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let row = '';
    let gap = 0;
    for (let file = 0; file < 8; file++) {
      const piece = cells[rank * 8 + file];
      if (!piece) gap++;
      else {
        row += (gap || '') + pieceToChar(piece);
        gap = 0;
      }
    }
    rows.push(row + (gap || ''));
  }
  return `${rows.join('/')} ${turn === WHITE ? 'w' : 'b'} ${castling || '-'} - 0 1`;
}

/** Checks the editor makes on top of the FEN parser: pawns cannot stand on the first or last rank. */
function validate(draft: Draft): { fen: string; error: string | null } {
  const pawnOnEdge = draft.cells.some((p, i) => p && typeOf(p) === PAWN && (i < 8 || i >= 56));
  try {
    // the parser drops castling rights the pieces cannot back, so the FEN shown is the honest one
    const fen = Position.fromFen(toFen(draft)).toFen();
    return { fen, error: pawnOnEdge ? 'Пешка не может стоять на первой или последней горизонтали' : null };
  } catch (e) {
    return { fen: toFen(draft), error: (e as Error).message };
  }
}

export function Editor() {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => draftFrom(START_FEN));
  const [tool, setTool] = useState<number | 'erase'>(makePiece(WHITE, QUEEN));
  const [flipped, setFlipped] = useState(false);
  const [fenInput, setFenInput] = useState<string | null>(null);
  const { fen, error } = useMemo(() => validate(draft), [draft]);

  function put(index: number, erase = false) {
    setDraft((d) => {
      const cells = [...d.cells];
      // clicking a square with the same piece takes it off: no need to switch to the eraser
      cells[index] = erase || tool === 'erase' || cells[index] === tool ? 0 : tool;
      return { ...d, cells };
    });
  }

  const toggleCastling = (flag: string) =>
    setDraft((d) => ({
      ...d,
      castling: 'KQkq'
        .split('')
        .filter((f) => (f === flag ? !d.castling.includes(f) : d.castling.includes(f)))
        .join(''),
    }));

  const order = Array.from({ length: 64 }, (_, i) => {
    const row = i >> 3;
    const col = i & 7;
    return flipped ? row * 8 + (7 - col) : (7 - row) * 8 + col;
  });

  const palette = (color: Color) => (
    <div className={styles.palette} role="radiogroup" aria-label={color === WHITE ? 'Белые фигуры' : 'Чёрные фигуры'}>
      {TYPES.map((type) => {
        const piece = makePiece(color, type);
        return (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={tool === piece}
            aria-label={pieceName(type, color)}
            onClick={() => setTool(piece)}
          >
            <Piece type={type} color={color} size="100%" />
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={styles.page}>
      <div className={styles.boardColumn}>
        {palette(flipped ? WHITE : BLACK)}
        <div className={styles.board} role="grid" aria-label="Расстановка">
          {order.map((index, cell) => {
            const piece = draft.cells[index];
            const light = ((index >> 3) + (index & 7)) % 2 === 1;
            const name = 'abcdefgh'[index & 7] + ((index >> 3) + 1);
            return (
              <button
                key={index}
                type="button"
                className={light ? styles.light : styles.dark}
                style={{ '--col': cell & 7, '--row': cell >> 3 } as CSSProperties}
                aria-label={piece ? `${name}, ${pieceName(typeOf(piece), colorOf(piece))}` : name}
                onClick={() => put(index)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  put(index, true);
                }}
              >
                {piece !== 0 && (
                  <svg viewBox="0 0 45 45" aria-hidden>
                    <PieceShape type={typeOf(piece)} color={colorOf(piece)} />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
        {palette(flipped ? BLACK : WHITE)}
      </div>

      <aside className={styles.side}>
        <div>
          <p className="eyebrow">Расстановка</p>
          <h1>Своя позиция</h1>
          <p className={styles.hint}>
            Выберите фигуру и щёлкайте по полям. Повторный щелчок или правая кнопка убирают фигуру.
          </p>
        </div>

        <div className={styles.tools}>
          <button type="button" className="btn" aria-pressed={tool === 'erase'} onClick={() => setTool('erase')}>
            Ластик
          </button>
          <button type="button" className="btn" onClick={() => setDraft(draftFrom(START_FEN))}>
            Начальная
          </button>
          <button type="button" className="btn" onClick={() => setDraft(draftFrom(EMPTY_FEN))}>
            Только короли
          </button>
          <button type="button" className="btn" onClick={() => setFlipped((f) => !f)}>
            Перевернуть
          </button>
        </div>

        <fieldset className={styles.group}>
          <legend>Ход</legend>
          {[WHITE, BLACK].map((c) => (
            <label key={c}>
              <input
                type="radio"
                name="turn"
                checked={draft.turn === c}
                onChange={() => setDraft((d) => ({ ...d, turn: c as Color }))}
              />
              {c === WHITE ? 'белых' : 'чёрных'}
            </label>
          ))}
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Рокировки</legend>
          {[
            ['K', 'белые 0-0'],
            ['Q', 'белые 0-0-0'],
            ['k', 'чёрные 0-0'],
            ['q', 'чёрные 0-0-0'],
          ].map(([flag, text]) => (
            <label key={flag}>
              <input type="checkbox" checked={draft.castling.includes(flag)} onChange={() => toggleCastling(flag)} />
              {text}
            </label>
          ))}
        </fieldset>

        <label className={styles.fen}>
          <span>FEN</span>
          <input
            value={fenInput ?? fen}
            spellCheck={false}
            onChange={(e) => setFenInput(e.target.value)}
            onBlur={() => {
              if (fenInput === null) return;
              try {
                setDraft(draftFrom(fenInput));
              } catch {
                // keep the text so it can be fixed; the error shows below
              }
              setFenInput(null);
            }}
          />
        </label>

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : (
          <p className={styles.ok}>Позиция корректна.</p>
        )}

        <div className={styles.go}>
          <button
            type="button"
            className="btn btn-go"
            disabled={!!error}
            onClick={() => navigate('/', { state: { startFen: fen } })}
          >
            Играть отсюда
          </button>
          <button
            type="button"
            className="btn"
            disabled={!!error}
            onClick={() => navigate('/analysis', { state: { startFen: fen } })}
          >
            Анализировать
          </button>
        </div>
      </aside>
    </div>
  );
}
