import { useTitle } from '@/lib/useTitle';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { WHITE } from '@/chess';
import { TERMINATION_TEXT, toPgn } from '@/game/state';
import { archive, type ArchivedGame } from '@/lib/archive';
import { plural } from '@/lib/plural';
import { Board } from '@/ui/board';
import { Icon } from '@/ui/icons/Icon';
import styles from './Archive.module.css';

const dateFormat = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/x-chess-pgn' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** From the person's side against the computer; between two friends, simply the score. */
function outcomeFor(entry: ArchivedGame): { text: string; tone: 'win' | 'loss' | 'draw' } {
  const { result, setup } = entry.game;
  const score = result!.result;
  if (score === '1/2-1/2') return { text: 'Ничья', tone: 'draw' };
  if (setup.mode !== 'computer') return { text: score === '1-0' ? 'Белые' : 'Чёрные', tone: 'win' };
  const humanWon = (score === '1-0') === (setup.humanColor === WHITE);
  return humanWon ? { text: 'Победа', tone: 'win' } : { text: 'Поражение', tone: 'loss' };
}

export function Archive() {
  useTitle('Архив партий');
  const [games, setGames] = useState<ArchivedGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'win' | 'draw' | 'loss'>('all');
  const navigate = useNavigate();

  useEffect(() => {
    archive
      .list()
      .then(setGames)
      .catch(() => setError('Архив недоступен: браузер не дал открыть хранилище'));
  }, []);

  async function remove(id: string) {
    await archive.remove(id);
    setGames((list) => list?.filter((g) => g.id !== id) ?? null);
    setConfirm(null);
  }

  const shown = games?.filter((g) => filter === 'all' || outcomeFor(g).tone === filter);

  const stats = games?.reduce(
    (acc, g) => {
      if (g.game.setup.mode === 'computer') acc[outcomeFor(g).tone]++;
      return acc;
    },
    { win: 0, loss: 0, draw: 0 },
  );

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className="eyebrow">Архив</p>
          <h1>Сыгранные партии</h1>
        </div>
        {stats && games!.length > 0 && (
          <dl className={styles.stats}>
            <div>
              <dt>побед</dt>
              <dd>{stats.win}</dd>
            </div>
            <div>
              <dt>ничьих</dt>
              <dd>{stats.draw}</dd>
            </div>
            <div>
              <dt>поражений</dt>
              <dd>{stats.loss}</dd>
            </div>
          </dl>
        )}
      </header>

      {games && games.length > 0 && (
        <div className={styles.toolbar}>
          <div className={styles.filters} role="radiogroup" aria-label="Показать">
            {(
              [
                ['all', 'Все'],
                ['win', 'Победы'],
                ['draw', 'Ничьи'],
                ['loss', 'Поражения'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={filter === value}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => download('gambit-archive.pgn', games.map((g) => toPgn(g.game)).join('\n\n'))}
          >
            <Icon name="download" />
            Все партии в PGN
          </button>
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}
      {games?.length === 0 && (
        <div className={styles.empty}>
          <p>Здесь будут законченные партии: с ходами, временем и итогом. Они хранятся только в этом браузере.</p>
          <Link to="/" className="btn btn-go">
            Сыграть первую
          </Link>
        </div>
      )}

      <ul className={styles.list}>
        {shown?.map((entry) => {
          const { game } = entry;
          const outcome = outcomeFor(entry);
          const last = game.moves.at(-1);
          return (
            <li key={entry.id} className={styles.card}>
              <div className={styles.thumb}>
                <Board
                  fen={last?.fen ?? game.setup.startFen}
                  orientation={game.setup.mode === 'computer' ? game.setup.humanColor : WHITE}
                  moves={[]}
                  label="Финальная позиция"
                />
              </div>
              <div className={styles.info}>
                <span className={styles.badge} data-tone={outcome.tone}>
                  {outcome.text}
                </span>
                <strong>
                  {game.setup.white.split(' · ')[0]} — {game.setup.black.split(' · ')[0]}
                </strong>
                <span className={styles.meta}>
                  {game.result!.result.replace(/1\/2/g, '½')} · {TERMINATION_TEXT[game.result!.termination]} ·{' '}
                  {plural(Math.ceil(game.moves.length / 2), ['ход', 'хода', 'ходов'])}
                  {game.setup.time && ` · ${game.setup.time.minutes}+${game.setup.time.increment}`}
                  {game.setup.mode === 'computer' && ` · уровень ${game.setup.level}`}
                </span>
                <time className={styles.meta}>{dateFormat.format(entry.finishedAt)}</time>
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    navigate('/analysis', {
                      state: { startFen: game.setup.startFen, moves: game.moves.map((m) => m.uci) },
                    })
                  }
                >
                  Разобрать
                </button>
                <button
                  type="button"
                  className="btn btn-icon"
                  aria-label="Скачать PGN"
                  title="Скачать PGN"
                  onClick={() =>
                    download(`gambit-${new Date(entry.finishedAt).toISOString().slice(0, 10)}.pgn`, toPgn(game))
                  }
                >
                  <Icon name="download" />
                </button>
                {confirm === entry.id ? (
                  <button type="button" className="btn btn-danger" onClick={() => remove(entry.id)}>
                    Удалить?
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-icon"
                    aria-label="Удалить партию"
                    title="Удалить"
                    onClick={() => setConfirm(entry.id)}
                  >
                    <Icon name="trash" />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {shown?.length === 0 && games!.length > 0 && <p className={styles.none}>Таких партий пока нет.</p>}
    </div>
  );
}
