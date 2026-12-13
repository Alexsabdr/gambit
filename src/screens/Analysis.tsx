import { useTitle } from '@/lib/useTitle';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  fromUci,
  parsePgn,
  parseSquare,
  PgnError,
  Position,
  START_FEN,
  toSan,
  toUci,
  WHITE,
  type Color,
} from '@/chess';
import { EngineCancelled, EngineClient } from '@/engine/client';
import type { EngineInfo } from '@/engine/protocol';
import { formatScore } from '@/engine/search';
import { fenOf, goTo, lineFrom, playMove, positionOf, type Line } from '@/game/analysis';
import { tally } from '@/game/review';
import { useReview } from '@/game/useReview';
import { plural } from '@/lib/plural';
import { Board, type Arrow } from '@/ui/board';
import { EvalBar } from '@/ui/eval/EvalBar';
import { EvalGraph } from '@/ui/graph/EvalGraph';
import { Icon } from '@/ui/icons/Icon';
import { Figurine, Scoresheet } from '@/ui/scoresheet/Scoresheet';
import styles from './Analysis.module.css';

const NBSP = '\u00a0';

interface Incoming {
  startFen?: string;
  moves?: string[];
}

/**
 * Where the line comes from: a game handed over by another screen, or a shared link with
 * `?fen=…&moves=e2e4,e7e5`. A broken link opens the start position instead of an error page.
 */
function initialLine(incoming: Incoming | null, params: URLSearchParams): Line {
  if (incoming) return lineFrom(incoming.startFen ?? START_FEN, incoming.moves ?? []);
  const fen = params.get('fen') ?? START_FEN;
  const moves = params.get('moves')?.split(',').filter(Boolean) ?? [];
  try {
    return lineFrom(fen, moves);
  } catch {
    return lineFrom(START_FEN);
  }
}

/** A link that opens this line at the analysis screen; the hash keeps it working on GitHub Pages. */
function shareLink(line: Line): string {
  const params = new URLSearchParams();
  if (line.startFen !== START_FEN) params.set('fen', line.startFen);
  const moves = line.moves.slice(0, line.ply).map((m) => m.uci);
  if (moves.length) params.set('moves', moves.join(','));
  const query = params.toString();
  return `${window.location.origin}${window.location.pathname}#/analysis${query ? `?${query}` : ''}`;
}

/** The engine's line written in SAN from the analysed position, numbered as on a scoresheet. */
function pvToSan(pos: Position, pv: string[], max = 10): { san: string; color: Color; number: number | null }[] {
  const copy = pos.clone();
  const out: { san: string; color: Color; number: number | null }[] = [];
  for (const uci of pv.slice(0, max)) {
    const move = fromUci(copy, uci);
    if (!move) break;
    const color = copy.turn;
    const number = color === WHITE || out.length === 0 ? copy.fullmove : null;
    out.push({ san: toSan(copy, move), color, number });
    copy.make(move);
  }
  return out;
}

export function Analysis() {
  useTitle('Анализ');
  const location = useLocation();
  const navigate = useNavigate();
  const incoming = location.state as Incoming | null;
  const [params] = useSearchParams();
  const [line, setLine] = useState<Line>(() => initialLine(incoming, params));
  const [copied, setCopied] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [engineOn, setEngineOn] = useState(true);
  const [info, setInfo] = useState<(EngineInfo & { fen: string }) | null>(null);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [engine] = useState(() => new EngineClient());
  const review = useReview(line);
  // the live engine rests while the review runs: two searches at once would only slow both down
  const liveEngine = engineOn && !review.running;

  const fen = fenOf(line);
  const position = useMemo(() => positionOf(line), [line]);
  const legal = useMemo(() => position.legalMoves(), [position]);
  const outcome = position.outcome();

  useEffect(() => () => engine.dispose(), [engine]);

  // Analyse the shown position for as long as it is shown; a new position cancels the old search.
  useEffect(() => {
    if (!liveEngine || outcome) return;
    const moves = line.moves.slice(0, line.ply).map((m) => m.uci);
    engine
      .analyse(line.startFen, moves, (i) => setInfo({ ...i, fen }), 40, 30_000)
      .catch((e) => {
        if (!(e instanceof EngineCancelled)) console.error(e);
      });
    return () => engine.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, line.ply, line.startFen, liveEngine]);

  // ← → through the line, unless the board has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('[role="application"], input, textarea')) return;
      if (e.key === 'ArrowLeft') setLine((l) => goTo(l, l.ply - 1));
      else if (e.key === 'ArrowRight') setLine((l) => goTo(l, l.ply + 1));
      else if (e.key === 'Home') setLine((l) => goTo(l, 0));
      else if (e.key === 'End') setLine((l) => goTo(l, l.moves.length));
      else if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) setFlipped((f) => !f);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const current = info && info.fen === fen && liveEngine ? info : null;
  const whiteScore =
    outcome?.kind === 'checkmate'
      ? outcome.winner === WHITE
        ? 30000
        : -30000
      : outcome
        ? 0
        : (current?.score ?? null);
  const label = outcome
    ? outcome.kind === 'checkmate'
      ? 'Мат'
      : 'Ничья'
    : current
      ? formatScore(current.score, true)
      : '…';
  const pv = current ? pvToSan(position, current.pv) : [];
  const arrows: Arrow[] = [];
  if (current?.pv[0]) {
    const from = parseSquare(current.pv[0].slice(0, 2));
    const to = parseSquare(current.pv[0].slice(2, 4));
    if (from !== null && to !== null) arrows.push({ from, to, tone: 'best' });
  }
  const last = line.ply > 0 ? line.moves[line.ply - 1].uci : null;
  const orientation: Color = flipped ? 8 : WHITE;
  const firstColor = Position.fromFen(line.startFen).turn;

  function copy(what: string, text: string) {
    void navigator.clipboard?.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  }

  function load() {
    const text = importText.trim();
    if (!text) return;
    try {
      if (/^[1-8pnbrqkPNBRQK/]+\s[wb]\s/.test(text)) {
        Position.fromFen(text);
        setLine(lineFrom(text));
      } else {
        const game = parsePgn(text);
        setLine(lineFrom(game.startFen, game.moves.map(toUci)));
      }
      setImportError(null);
      setImportText('');
    } catch (e) {
      const ply = e instanceof PgnError && e.ply ? ` (полуход ${e.ply})` : '';
      setImportError((e instanceof Error ? e.message : String(e)) + ply);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.boardRow}>
        {engineOn && <EvalBar score={whiteScore} label={label} flipped={flipped} />}
        <div className={styles.board}>
          <Board
            fen={fen}
            orientation={orientation}
            moves={legal}
            lastMove={last ? { from: parseSquare(last.slice(0, 2))!, to: parseSquare(last.slice(2, 4))! } : null}
            arrows={arrows}
            onMove={(m) => setLine((l) => playMove(l, toUci(m)))}
            label="Доска для анализа"
          />
        </div>
      </div>

      <aside className={styles.side}>
        <div className={styles.engine}>
          <div className={styles.engineHead}>
            <button
              type="button"
              role="switch"
              aria-checked={engineOn}
              className={styles.switch}
              onClick={() => setEngineOn((o) => !o)}
            >
              <span aria-hidden />
              Движок
            </button>
            {engineOn && current && (
              <span className={styles.depth}>
                глубина {current.depth} · {Math.round(current.nodes / Math.max(1, current.timeMs))} тыс. поз./с
              </span>
            )}
          </div>
          {engineOn && (
            <p className={styles.pv}>
              {outcome ? (
                <span>{outcome.kind === 'checkmate' ? 'На доске мат.' : 'Позиция ничейная по правилам.'}</span>
              ) : pv.length === 0 ? (
                <span className={styles.muted}>Считаю…</span>
              ) : (
                <>
                  <strong>{label}</strong>
                  {pv.map((m, i) => (
                    <span key={i}>
                      {m.number !== null && `${m.number}${m.color === WHITE ? '.' : '…'}${NBSP}`}
                      <Figurine san={m.san} />
                    </span>
                  ))}
                </>
              )}
            </p>
          )}
        </div>

        {line.moves.length >= 2 && (
          <div className={styles.review}>
            {review.review ? (
              <>
                <EvalGraph
                  scores={review.review.scores}
                  verdicts={review.review.verdicts}
                  current={line.ply}
                  onSelect={(p) => setLine((l) => goTo(l, p))}
                />
                <ReviewTally verdicts={review.review.verdicts} firstColor={firstColor} />
              </>
            ) : review.running ? (
              <div className={styles.progress} role="progressbar" aria-valuenow={Math.round(review.progress * 100)}>
                <span style={{ width: `${review.progress * 100}%` }} />
                <small>Разбираю партию… {Math.round(review.progress * 100)}%</small>
              </div>
            ) : (
              <button type="button" className="btn" onClick={review.start}>
                Разобрать партию: найти ошибки
              </button>
            )}
          </div>
        )}

        <Scoresheet
          marks={review.review?.verdicts}
          sans={line.moves.map((m) => m.san)}
          firstColor={firstColor}
          firstNumber={Number(line.startFen.split(' ')[5] ?? 1)}
          current={line.ply}
          onSelect={(p) => setLine((l) => goTo(l, p))}
        />

        <div className={styles.nav}>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="К началу"
            onClick={() => setLine((l) => goTo(l, 0))}
          >
            <Icon name="first" />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Ход назад"
            onClick={() => setLine((l) => goTo(l, l.ply - 1))}
          >
            <Icon name="prev" />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Ход вперёд"
            onClick={() => setLine((l) => goTo(l, l.ply + 1))}
          >
            <Icon name="next" />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="К концу"
            onClick={() => setLine((l) => goTo(l, l.moves.length))}
          >
            <Icon name="last" />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Перевернуть доску"
            onClick={() => setFlipped((f) => !f)}
          >
            <Icon name="flip" />
          </button>
          <button
            type="button"
            className="btn"
            disabled={!!outcome}
            title="Начать партию из этой позиции"
            onClick={() => navigate('/', { state: { startFen: fen } })}
          >
            Играть отсюда
          </button>
        </div>

        <details className={styles.import}>
          <summary>Загрузить FEN или PGN</summary>
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={4}
            spellCheck={false}
            placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
            aria-label="FEN или PGN"
          />
          {importError && <p className={styles.importError}>{importError}</p>}
          <div className={styles.importActions}>
            <button type="button" className="btn" onClick={load}>
              Загрузить
            </button>
            <button type="button" className="btn" onClick={() => copy('fen', fen)}>
              <Icon name="copy" />
              {copied === 'fen' ? 'Скопировано' : 'FEN'}
            </button>
            <button type="button" className="btn" onClick={() => copy('link', shareLink(line))}>
              <Icon name="copy" />
              {copied === 'link' ? 'Скопировано' : 'Ссылка'}
            </button>
          </div>
        </details>
      </aside>
    </div>
  );
}

function ReviewTally({ verdicts, firstColor }: { verdicts: Parameters<typeof tally>[0]; firstColor: Color }) {
  const sides = tally(verdicts, firstColor);
  const row = (name: string, side: (typeof sides)['white']) => (
    <span>
      <b>{name}</b> {plural(side['??'], ['зевок', 'зевка', 'зевков'])} ·{' '}
      {plural(side['?'], ['ошибка', 'ошибки', 'ошибок'])} ·{' '}
      {plural(side['?!'], ['неточность', 'неточности', 'неточностей'])}
    </span>
  );
  return (
    <p className={styles.tally}>
      {row('Белые', sides.white)}
      {row('Чёрные', sides.black)}
    </p>
  );
}
