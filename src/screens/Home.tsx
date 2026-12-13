import { useTitle } from '@/lib/useTitle';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { BLACK, Position, START_FEN, WHITE, type Color } from '@/chess';
import { LEVELS, levelOf } from '@/engine/levels';
import { useGame } from '@/game/GameProvider';
import type { GameSetup, Mode, TimeControl } from '@/game/state';
import { Board } from '@/ui/board';
import styles from './Home.module.css';

const TIMES: { label: string; note: string; time: TimeControl | null }[] = [
  { label: 'Без часов', note: 'не спеша', time: null },
  { label: '3 + 2', note: 'блиц', time: { minutes: 3, increment: 2 } },
  { label: '5 + 3', note: 'блиц', time: { minutes: 5, increment: 3 } },
  { label: '10 + 5', note: 'рапид', time: { minutes: 10, increment: 5 } },
  { label: '15 + 10', note: 'рапид', time: { minutes: 15, increment: 10 } },
  { label: '30 + 0', note: 'классика', time: { minutes: 30, increment: 0 } },
];

type ColorChoice = 'white' | 'random' | 'black';

/** The last position of Morphy's game at the opera, 1858: a picture every player knows. */
const SHOWCASE = '1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17';

const SETTINGS_KEY = 'gambit.setup';

interface Saved {
  mode: Mode;
  color: ColorChoice;
  level: number;
  time: number;
  white: string;
  black: string;
  autoFlip: boolean;
}

function loadSaved(): Saved {
  const fallback: Saved = {
    mode: 'computer',
    color: 'white',
    level: 3,
    time: 0,
    white: 'Белые',
    black: 'Чёрные',
    autoFlip: false,
  };
  try {
    return { ...fallback, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Saved>) };
  } catch {
    return fallback;
  }
}

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; note?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className={styles.field}>
      <legend>{label}</legend>
      <div className={styles.options} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            className={styles.option}
            onClick={() => onChange(o.value)}
          >
            <span>{o.label}</span>
            {o.note && <small>{o.note}</small>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Home() {
  useTitle('Новая партия');
  const navigate = useNavigate();
  const location = useLocation();
  const { game, start } = useGame();
  const [saved, setSaved] = useState(loadSaved);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const startFen = (location.state as { startFen?: string } | null)?.startFen ?? START_FEN;
  const fromEditor = startFen !== START_FEN;
  const inProgress = game && !game.result && game.moves.length > 0;

  const update = (patch: Partial<Saved>) => {
    const next = { ...saved, ...patch };
    setSaved(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  };

  function begin() {
    const humanColor: Color =
      saved.color === 'random' ? (Math.random() < 0.5 ? WHITE : BLACK) : saved.color === 'white' ? WHITE : BLACK;
    const computer = levelOf(saved.level).title;
    const setup: GameSetup = {
      mode: saved.mode,
      humanColor,
      level: saved.level,
      time: TIMES[saved.time].time,
      startFen,
      white: saved.mode === 'friend' ? saved.white || 'Белые' : humanColor === WHITE ? 'Вы' : `Компьютер · ${computer}`,
      black:
        saved.mode === 'friend' ? saved.black || 'Чёрные' : humanColor === BLACK ? 'Вы' : `Компьютер · ${computer}`,
      autoFlip: saved.mode === 'friend' && saved.autoFlip,
    };
    start(setup);
    navigate('/play');
  }

  const level = levelOf(saved.level);
  const preview = fromEditor ? startFen : SHOWCASE;

  return (
    <div className={styles.page}>
      <section className={styles.intro}>
        <p className="eyebrow">Шахматы в браузере</p>
        <h1>
          Партия за&nbsp;доской,
          <br />
          без регистрации
        </h1>
        <p className={styles.lead}>
          Компьютер на восьми уровнях, часы с&nbsp;добавлением, бланк партии и&nbsp;разбор с&nbsp;движком. Всё работает
          прямо на&nbsp;этой странице, партии хранятся у&nbsp;вас.
        </p>
        <figure className={styles.showcase}>
          <Board fen={preview} orientation={WHITE} moves={[]} label="Пример позиции" />
          <figcaption>
            {fromEditor
              ? 'Позиция из расстановки: партия начнётся с неё.'
              : 'Морфи — герцог Брауншвейгский и граф Изуар, Париж, 1858. Финал: мат ладьёй на d8.'}
          </figcaption>
        </figure>
      </section>

      <section className={styles.panel} aria-labelledby="new-game">
        {inProgress && (
          <div className={styles.resume}>
            <div className={styles.resumeBoard} aria-hidden>
              <Board
                fen={game.moves.at(-1)!.fen}
                orientation={game.setup.mode === 'computer' ? game.setup.humanColor : WHITE}
                moves={[]}
              />
            </div>
            <div className={styles.resumeText}>
              <strong>Партия не закончена</strong>
              <span>
                {game.setup.white} — {game.setup.black}, {Math.ceil(game.moves.length / 2)}-й ход
              </span>
            </div>
            <button type="button" className="btn" onClick={() => navigate('/play')}>
              Вернуться
            </button>
          </div>
        )}

        <h2 id="new-game">Новая партия</h2>

        <Segmented<Mode>
          label="Соперник"
          value={saved.mode}
          onChange={(mode) => update({ mode })}
          options={[
            { value: 'computer', label: 'Компьютер' },
            { value: 'friend', label: 'Друг', note: 'за одной доской' },
          ]}
        />

        {saved.mode === 'computer' ? (
          <>
            <Segmented<ColorChoice>
              label="Вы играете"
              value={saved.color}
              onChange={(color) => update({ color })}
              options={[
                { value: 'white', label: 'Белыми' },
                { value: 'random', label: 'Жребий' },
                { value: 'black', label: 'Чёрными' },
              ]}
            />
            <fieldset className={styles.field}>
              <legend>Сила компьютера</legend>
              <div className={styles.levels} role="radiogroup" aria-label="Сила компьютера">
                {LEVELS.map((l) => (
                  <button
                    key={l.level}
                    type="button"
                    role="radio"
                    aria-checked={l.level === saved.level}
                    aria-label={`${l.level} — ${l.title}`}
                    onClick={() => update({ level: l.level })}
                    style={{ '--h': `${30 + l.level * 8.75}%` } as React.CSSProperties}
                  >
                    {l.level}
                  </button>
                ))}
              </div>
              <p className={styles.levelNote}>
                <strong>{level.title}.</strong>{' '}
                {level.timeMs
                  ? `Считает до ${(level.timeMs / 1000).toLocaleString('ru')} с на ход.`
                  : level.blunder
                    ? 'Иногда зевает, как живой новичок.'
                    : 'Не зевает, но видит недалеко.'}
              </p>
            </fieldset>
          </>
        ) : (
          <fieldset className={styles.field}>
            <legend>Игроки</legend>
            <div className={styles.names}>
              <label>
                <span>Белые</span>
                <input value={saved.white} maxLength={40} onChange={(e) => update({ white: e.target.value })} />
              </label>
              <label>
                <span>Чёрные</span>
                <input value={saved.black} maxLength={40} onChange={(e) => update({ black: e.target.value })} />
              </label>
            </div>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={saved.autoFlip}
                onChange={(e) => update({ autoFlip: e.target.checked })}
              />
              Поворачивать доску к тому, кто ходит
            </label>
          </fieldset>
        )}

        <Segmented<number>
          label="Контроль времени"
          value={saved.time}
          onChange={(time) => update({ time })}
          options={TIMES.map((t, i) => ({ value: i, label: t.label, note: t.note }))}
        />

        {confirmReplace ? (
          <div className={styles.replace} role="alert">
            <span>Незаконченная партия пропадёт: в архив попадают только завершённые.</span>
            <button type="button" className="btn btn-go" onClick={begin}>
              Всё равно начать
            </button>
            <button type="button" className="btn" onClick={() => setConfirmReplace(false)}>
              Отмена
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={`btn btn-go ${styles.start}`}
            onClick={() => (inProgress ? setConfirmReplace(true) : begin())}
          >
            {inProgress ? 'Начать новую партию' : 'Начать партию'}
          </button>
        )}
        {fromEditor && (
          <p className={styles.small}>
            Начальная позиция: <code>{startFen}</code>, ходят{' '}
            {Position.fromFen(startFen).turn === WHITE ? 'белые' : 'чёрные'}.
          </p>
        )}
      </section>
    </div>
  );
}
