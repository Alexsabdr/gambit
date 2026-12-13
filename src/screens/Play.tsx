import { useTitle } from '@/lib/useTitle';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { parseSquare, WHITE, type Color } from '@/chess';
import { levelOf } from '@/engine/levels';
import { useGame } from '@/game/GameProvider';
import { fenAt, remaining, TERMINATION_TEXT, toPgn, turnAt } from '@/game/state';
import { captured } from '@/lib/material';
import { downloadText, pgnName } from '@/lib/download';
import { plural } from '@/lib/plural';
import { speakMove } from '@/lib/speech';
import { useNow } from '@/lib/useNow';
import { Board } from '@/ui/board';
import { Clock } from '@/ui/clock/Clock';
import { Icon } from '@/ui/icons/Icon';
import { Piece } from '@/ui/piece';
import { Scoresheet } from '@/ui/scoresheet/Scoresheet';
import styles from './Play.module.css';

const RESULT_TITLE = { '1-0': 'Белые победили', '0-1': 'Чёрные победили', '1/2-1/2': 'Ничья' } as const;

export function Play() {
  const g = useGame();
  const { game } = g;
  const navigate = useNavigate();
  const [flipped, setFlipped] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [drawOffer, setDrawOffer] = useState<Color | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resultOpen, setResultOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  // the tab says whose move it is, so a game in a background tab is not forgotten
  useTitle(
    !game
      ? 'Партия'
      : game.result
        ? 'Партия окончена'
        : turnAt(game) === (game.setup.mode === 'computer' ? game.setup.humanColor : turnAt(game))
          ? game.setup.mode === 'computer'
            ? 'Ваш ход'
            : `Ход ${turnAt(game) === WHITE ? 'белых' : 'чёрных'}`
          : 'Компьютер думает',
  );
  const clocksRunning = !!game?.clocks && !game.result && game.turnStartedAt !== null;
  const now = useNow(clocksRunning);

  // Notices fade on their own.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // Keys: ← → walk through the game (unless the board has focus and wants the arrows), F flips the board,
  // H asks for a hint. Letters are read by their place on the keyboard, so they work in the Russian layout too.
  useEffect(() => {
    if (!game) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || target.closest('input, textarea')) return;
      const onBoard = !!target.closest('[role="application"]');
      const current = game.cursor ?? game.moves.length;
      if (e.key === 'ArrowLeft' && !onBoard) g.view(current - 1);
      else if (e.key === 'ArrowRight' && !onBoard) g.view(current + 1);
      else if (e.key === 'Home' && !onBoard) g.view(0);
      else if (e.key === 'End' && !onBoard) g.view(null);
      else if (e.code === 'KeyF') setFlipped((f) => !f);
      else if (e.code === 'KeyH' && game.setup.mode === 'computer' && !g.thinking) g.askHint();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, g]);

  if (!game) {
    return (
      <div className={styles.empty}>
        <h1>Партии пока нет</h1>
        <p>Выберите соперника и контроль времени — доска появится здесь.</p>
        <Link to="/" className="btn btn-go">
          Новая партия
        </Link>
      </div>
    );
  }

  const { setup } = game;
  const ply = game.cursor ?? game.moves.length;
  const fen = fenAt(game, ply);
  const turn = turnAt(game);
  const facing: Color =
    setup.mode === 'computer' ? setup.humanColor : setup.autoFlip && !game.result ? turnAt(game, ply) : WHITE;
  const bottom: Color = facing ^ (flipped ? 8 : 0);
  const top = (bottom ^ 8) as Color;
  const clocks = remaining(game, now);
  const material = captured(setup.startFen, fen);
  const shownMove = ply > 0 ? game.moves[ply - 1].uci : null;
  const lastMove = shownMove
    ? { from: parseSquare(shownMove.slice(0, 2))!, to: parseSquare(shownMove.slice(2, 4))! }
    : null;
  const firstColor = turnAt(game, 0);
  const lastPlayed = game.moves.at(-1);
  const lastSpoken = lastPlayed
    ? `${turnAt(game, game.moves.length - 1) === WHITE ? 'Белые' : 'Чёрные'}: ${speakMove(lastPlayed.san)}`
    : '';
  const firstNumber = Number(setup.startFen.split(' ')[5] ?? 1);

  const status = game.result
    ? `${RESULT_TITLE[game.result.result]}: ${TERMINATION_TEXT[game.result.termination]}`
    : g.thinking
      ? 'Компьютер думает…'
      : game.cursor !== null
        ? `Просмотр: ${ply === 0 ? 'начальная позиция' : `после ${Math.ceil(ply / 2)}-го хода`}`
        : `Ход ${turn === WHITE ? 'белых' : 'чёрных'}${g.position?.inCheck() ? ', шах' : ''}`;

  const plate = (color: Color) => {
    const name = color === WHITE ? setup.white : setup.black;
    const [title, subtitle] = name.split(' · ');
    const mine = material[color];
    const ms = clocks ? clocks[color === WHITE ? 0 : 1] : null;
    const active = !game.result && turn === color;
    return (
      <div className={`${styles.plate} ${active ? styles.toMove : ''}`}>
        <span className={styles.stone} data-color={color === WHITE ? 'white' : 'black'} aria-hidden />
        <div className={styles.who}>
          <strong>{title}</strong>
          <span className={styles.captured} aria-label={`Взято: ${mine.pieces.length}`}>
            {subtitle && <em>{subtitle}</em>}
            {mine.pieces.map((type, i) => (
              <Piece key={i} type={type} color={(color ^ 8) as Color} size={17} />
            ))}
            {mine.lead > 0 && <b>+{mine.lead}</b>}
          </span>
        </div>
        {ms !== null && <Clock ms={ms} running={clocksRunning && turn === color} low={ms < 20_000} />}
      </div>
    );
  };

  const offerDraw = () => {
    if (setup.mode === 'computer') {
      setNotice(g.offerDraw() ? 'Компьютер согласился на ничью' : 'Компьютер отклонил ничью и играет дальше');
    } else {
      setDrawOffer(turn);
    }
  };

  const copyPgn = async () => {
    await navigator.clipboard?.writeText(toPgn(game));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={styles.page}>
      <div className={styles.boardColumn}>
        {plate(top)}
        <div className={styles.boardWrap}>
          <Board
            fen={fen}
            orientation={bottom}
            moves={g.playable}
            lastMove={lastMove}
            arrows={game.cursor === null && !game.result && g.hint ? [g.hint] : []}
            onMove={(m) => {
              setDrawOffer(null);
              g.move(m);
            }}
            premoves={g.premoves}
            premove={g.premove}
            onPremove={g.setPremove}
            label={`Доска. ${status}`}
          />
          {game.result && resultOpen && (
            <div className={styles.result} role="dialog" aria-labelledby="result-title">
              <p className="eyebrow">Партия окончена</p>
              <h2 id="result-title">{RESULT_TITLE[game.result.result]}</h2>
              <p className={styles.reason}>
                {game.result.result.replace(/1\/2/g, '½')} · {TERMINATION_TEXT[game.result.termination]} ·{' '}
                {plural(Math.ceil(game.moves.length / 2), ['ход', 'хода', 'ходов'])}
              </p>
              <div className={styles.resultActions}>
                <button
                  type="button"
                  className="btn btn-go"
                  onClick={() =>
                    g.start({
                      ...setup,
                      humanColor: setup.mode === 'computer' ? ((setup.humanColor ^ 8) as Color) : setup.humanColor,
                      white: setup.black,
                      black: setup.white,
                    })
                  }
                >
                  Реванш другим цветом
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    navigate('/analysis', { state: { startFen: setup.startFen, moves: game.moves.map((m) => m.uci) } })
                  }
                >
                  Разобрать с движком
                </button>
                <button type="button" className="btn" onClick={copyPgn}>
                  <Icon name="copy" />
                  {copied ? 'Скопировано' : 'PGN'}
                </button>
                <button
                  type="button"
                  className="btn btn-icon"
                  aria-label="Скачать PGN"
                  title="Скачать PGN"
                  onClick={() => downloadText(pgnName(game.startedAt), toPgn(game))}
                >
                  <Icon name="download" />
                </button>
              </div>
              <button
                type="button"
                className={styles.closeResult}
                aria-label="Скрыть"
                onClick={() => setResultOpen(false)}
              >
                <Icon name="close" />
              </button>
            </div>
          )}
        </div>
        {plate(bottom)}
      </div>

      <aside className={styles.side}>
        <p className={styles.status} aria-live="polite">
          {g.thinking && <span className={styles.dots} aria-hidden />}
          {status}
        </p>
        <p className="visually-hidden" aria-live="polite">
          {lastSpoken}
        </p>

        {drawOffer !== null && !game.result && (
          <div className={styles.offer}>
            <span>{drawOffer === WHITE ? 'Белые' : 'Чёрные'} предлагают ничью</span>
            <button type="button" className="btn" onClick={() => (g.agreeDraw(), setDrawOffer(null))}>
              Принять
            </button>
            <button type="button" className="btn" onClick={() => setDrawOffer(null)}>
              Нет
            </button>
          </div>
        )}
        {notice && <p className={styles.notice}>{notice}</p>}
        {g.error && <p className={styles.error}>{g.error}</p>}

        <Scoresheet
          sans={game.moves.map((m) => m.san)}
          times={setup.time ? game.moves.map((m) => m.spentMs) : undefined}
          firstColor={firstColor}
          firstNumber={firstNumber}
          current={ply}
          onSelect={(p) => g.view(p)}
          result={game.result?.result}
          footnote={
            game.result
              ? TERMINATION_TEXT[game.result.termination]
              : setup.mode === 'computer'
                ? `Уровень ${setup.level}: ${levelOf(setup.level).title}`
                : undefined
          }
        />

        <div className={styles.nav} role="group" aria-label="Просмотр партии">
          <button
            type="button"
            className="btn btn-icon"
            aria-label="К началу"
            disabled={ply === 0}
            onClick={() => g.view(0)}
          >
            <Icon name="first" />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Ход назад"
            disabled={ply === 0}
            onClick={() => g.view(ply - 1)}
          >
            <Icon name="prev" />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Ход вперёд"
            disabled={game.cursor === null}
            onClick={() => g.view(ply + 1)}
          >
            <Icon name="next" />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="К текущей позиции"
            disabled={game.cursor === null}
            onClick={() => g.view(null)}
          >
            <Icon name="last" />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Перевернуть доску"
            title="Перевернуть доску"
            onClick={() => setFlipped((f) => !f)}
          >
            <Icon name="flip" />
          </button>
        </div>

        {!game.result && (
          <div className={styles.actions}>
            <button type="button" className="btn" disabled={!g.canTakeback} onClick={g.takeback}>
              <Icon name="back" />
              Вернуть ход
            </button>
            {setup.mode === 'computer' && (
              <button type="button" className="btn" disabled={g.thinking || game.cursor !== null} onClick={g.askHint}>
                <Icon name="hint" />
                Подсказка
              </button>
            )}
            <button type="button" className="btn" disabled={game.moves.length < 2} onClick={offerDraw}>
              <Icon name="draw" />
              Ничья?
            </button>
            {confirmResign ? (
              <span className={styles.confirm}>
                <button type="button" className="btn btn-danger" onClick={() => (g.resign(), setConfirmResign(false))}>
                  Да, сдаюсь
                </button>
                <button type="button" className="btn" onClick={() => setConfirmResign(false)}>
                  Отмена
                </button>
              </span>
            ) : (
              <button type="button" className="btn btn-danger" onClick={() => setConfirmResign(true)}>
                <Icon name="flag" />
                Сдаться
              </button>
            )}
          </div>
        )}
        {game.result && (
          <div className={styles.actions}>
            <Link to="/" className="btn btn-go">
              Новая партия
            </Link>
            {!resultOpen && (
              <button type="button" className="btn" onClick={() => setResultOpen(true)}>
                Итог
              </button>
            )}
          </div>
        )}
        <p className={styles.keys}>
          <kbd>←</kbd> <kbd>→</kbd> ходы · <kbd>F</kbd> перевернуть
          {setup.mode === 'computer' && (
            <>
              {' '}
              · <kbd>H</kbd> подсказка
            </>
          )}
        </p>
      </aside>
    </div>
  );
}
