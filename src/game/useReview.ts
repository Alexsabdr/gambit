import { useEffect, useState } from 'react';
import { WHITE } from '@/chess';
import { EngineCancelled, EngineClient } from '@/engine/client';
import { MATE } from '@/engine/search';
import { goTo, positionOf, type Line } from './analysis';
import { judge, type Verdict } from './review';

export interface Review {
  scores: number[];
  verdicts: Verdict[];
}

/** Short searches are enough to find mistakes: a review of forty moves takes about twenty seconds. */
const DEPTH = 9;
const TIME_MS = 300;

/**
 * Evaluates every position of a line, one after another, in a worker of its own.
 * Starting again or changing the line throws away the run in progress.
 */
export function useReview(line: Line) {
  const key = `${line.startFen}|${line.moves.map((m) => m.uci).join(' ')}`;
  const [run, setRun] = useState<{ key: string; progress: number; review: Review | null } | null>(null);
  const [engine] = useState(() => new EngineClient());

  useEffect(() => () => engine.dispose(), [engine]);

  // a different line makes the old review meaningless
  const current = run?.key === key ? run : null;

  useEffect(() => {
    if (!current || current.review) return;
    let stopped = false;
    (async () => {
      const scores: number[] = [];
      for (let ply = 0; ply <= line.moves.length; ply++) {
        const pos = positionOf(goTo(line, ply));
        const outcome = pos.outcome();
        if (outcome) {
          scores.push(outcome.kind === 'checkmate' ? (outcome.winner === WHITE ? MATE : -MATE) : 0);
        } else {
          const ucis = line.moves.slice(0, ply).map((m) => m.uci);
          const { score } = await engine.analyse(line.startFen, ucis, () => {}, DEPTH, TIME_MS);
          scores.push(score);
        }
        if (stopped) return;
        setRun({ key, progress: (ply + 1) / (line.moves.length + 1), review: null });
      }
      setRun({ key, progress: 1, review: { scores, verdicts: judge(scores, positionOf(goTo(line, 0)).turn) } });
    })().catch((e) => {
      if (!(e instanceof EngineCancelled) && !stopped) setRun(null);
    });
    return () => {
      stopped = true;
      engine.cancel();
    };
    // the run starts once per request; `line` is fixed by `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, current?.review, run === null]);

  return {
    running: !!current && !current.review,
    progress: current?.progress ?? 0,
    review: current?.review ?? null,
    start: () => setRun({ key, progress: 0, review: null }),
  };
}
