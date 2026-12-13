import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { fromUci, parseSquare, toUci, type Move, type Position } from '@/chess';
import { EngineCancelled, EngineClient } from '@/engine/client';
import { archive } from '@/lib/archive';
import { loadCurrent, saveCurrent } from '@/lib/persist';
import { play, soundFor } from '@/lib/sound';
import type { Arrow } from '@/ui/board';
import { gameReducer, livePosition, newGame, remaining, turnAt, type GameSetup, type GameState } from './state';

interface GameApi {
  game: GameState | null;
  /** The current position with its history; null without a game. */
  position: Position | null;
  /** Legal moves the person at the board may make now. */
  playable: Move[];
  thinking: boolean;
  hint: Arrow | null;
  error: string | null;
  /** Moves the person may queue while the computer thinks, and the one queued. */
  premoves: Move[];
  premove: Move | null;
  setPremove(move: Move | null): void;
  start(setup: GameSetup): void;
  move(move: Move): void;
  takeback(): void;
  resign(): void;
  /** Against the computer the answer comes from its evaluation; between two people the UI asks the other. */
  offerDraw(): boolean;
  agreeDraw(): void;
  view(ply: number | null): void;
  askHint(): void;
  canTakeback: boolean;
}

const GameContext = createContext<GameApi | null>(null);

/** Never move instantly: an answer in 10 ms feels like a glitch, not like a reply. */
const MIN_THINK_MS = 350;
const LOW_TIME_MS = 10_000;

type Holder = { state: GameState | null };
type Action = { type: 'start'; game: GameState } | { type: 'game'; action: Parameters<typeof gameReducer>[1] };

function reducer(holder: Holder, action: Action): Holder {
  if (action.type === 'start') return { state: action.game };
  if (!holder.state) return holder;
  return { state: gameReducer(holder.state, action.action) };
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [{ state: game }, dispatchRaw] = useReducer(reducer, null, () => ({ state: loadCurrent() }));
  const [hint, setHint] = useState<Arrow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [premove, setPremove] = useState<Move | null>(null);
  const [engine] = useState(() => new EngineClient());
  const lastScore = useRef(0);
  const archived = useRef<string | null>(null);

  const dispatch = useCallback((action: Parameters<typeof gameReducer>[1]) => {
    try {
      dispatchRaw({ type: 'game', action });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const position = useMemo(() => (game ? livePosition(game) : null), [game]);
  const computerTurn =
    !!game && !game.result && game.setup.mode === 'computer' && turnAt(game) !== game.setup.humanColor;

  useEffect(() => () => engine.dispose(), [engine]);

  // Save on every change; a finished game also goes to the archive, once.
  useEffect(() => {
    saveCurrent(game);
    if (game?.result && archived.current !== game.id && game.moves.length > 0) {
      archived.current = game.id;
      void archive.save(game).catch(() => setError('Не удалось сохранить партию в архив'));
    }
  }, [game]);

  // Sounds follow the record, so they also play for the computer's moves.
  const lastSan = game?.moves.at(-1)?.san;
  const plies = game?.moves.length ?? 0;
  useEffect(() => {
    if (lastSan) play(soundFor(lastSan));
  }, [lastSan, plies]);
  const over = !!game?.result;
  useEffect(() => {
    if (over) play('end');
  }, [over]);

  // The computer's move.
  useEffect(() => {
    if (!computerTurn || !game) return;
    let cancelled = false;
    const started = Date.now();
    engine
      .bestMove(
        game.setup.startFen,
        game.moves.map((m) => m.uci),
        game.setup.level,
      )
      .then(async ({ best, score }) => {
        lastScore.current = score;
        const wait = MIN_THINK_MS - (Date.now() - started);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        if (!cancelled) dispatch({ type: 'move', uci: best, at: Date.now() });
      })
      .catch((e) => {
        if (!(e instanceof EngineCancelled) && !cancelled) setError(`Движок не ответил: ${(e as Error).message}`);
      });
    return () => {
      cancelled = true;
      engine.cancel();
    };
    // The game id and move count say everything about when to think; the rest of `game` changes with views.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computerTurn, game?.id, game?.moves.length, engine, dispatch]);

  // The flag falls exactly when the running clock reaches zero, not at the next tick.
  useEffect(() => {
    if (!game?.clocks || game.result || game.turnStartedAt === null) return;
    const left = remaining(game, Date.now())!;
    const running = turnAt(game) === 0 ? left[0] : left[1];
    const timer = setTimeout(() => dispatch({ type: 'flag', at: Date.now() }), running + 5);
    return () => clearTimeout(timer);
  }, [game, dispatch]);

  // While the computer thinks, the person may queue a move: any pseudo-legal move of their own pieces,
  // seen as if it were already their turn. Legality is settled when the turn comes.
  const premoves = useMemo(() => {
    if (!computerTurn || !position || game?.cursor !== null) return [];
    const ahead = position.clone();
    ahead.makeNull();
    return ahead.pseudoLegalMoves();
  }, [computerTurn, position, game?.cursor]);

  // The turn has come: play the queued move if it is still legal, otherwise drop it quietly.
  useEffect(() => {
    if (computerTurn || !premove || !position || !game || game.result) return;
    const legal = position
      .legalMoves()
      .find((m) => m.from === premove.from && m.to === premove.to && m.promotion === premove.promotion);
    const timer = setTimeout(() => {
      setPremove(null);
      if (legal) dispatch({ type: 'move', uci: toUci(legal), at: Date.now() });
    }, 0);
    return () => clearTimeout(timer);
  }, [computerTurn, premove, position, game, dispatch]);

  // Ten seconds left on the person's clock: one quiet beep, as a real clock's warning would.
  useEffect(() => {
    if (!game?.clocks || game.result || game.turnStartedAt === null) return;
    const mover = turnAt(game);
    if (game.setup.mode === 'computer' && mover !== game.setup.humanColor) return;
    const left = remaining(game, Date.now())![mover === 0 ? 0 : 1];
    if (left <= LOW_TIME_MS) return;
    const timer = setTimeout(() => play('low-time'), left - LOW_TIME_MS);
    return () => clearTimeout(timer);
  }, [game]);

  // A hint belongs to one position.
  const [hintFor, setHintFor] = useState(plies);
  if (hintFor !== plies) {
    setHintFor(plies);
    setHint(null);
  }

  const playable = useMemo(() => {
    if (!game || !position || game.result || game.cursor !== null || computerTurn) return [];
    return position.legalMoves();
  }, [game, position, computerTurn]);

  const api: GameApi = {
    game,
    position,
    playable,
    // the engine runs exactly while it is the computer's turn
    thinking: computerTurn,
    hint,
    error,
    premoves,
    premove: game?.result ? null : premove,
    setPremove,
    start(setup) {
      engine.newGame();
      setHint(null);
      setPremove(null);
      dispatchRaw({ type: 'start', game: newGame(setup, Date.now()) });
    },
    move(move) {
      if (!position) return;
      const legal = position
        .legalMoves()
        .find((m) => m.from === move.from && m.to === move.to && m.promotion === move.promotion);
      if (!legal) return;
      dispatch({ type: 'move', uci: toUci(move), at: Date.now() });
    },
    takeback() {
      if (!game) return;
      engine.cancel();
      setPremove(null);
      const plies = game.setup.mode === 'computer' ? (turnAt(game) === game.setup.humanColor ? 2 : 1) : 1;
      dispatch({ type: 'takeback', plies: Math.min(plies, game.moves.length), at: Date.now() });
    },
    resign() {
      if (!game) return;
      const color = game.setup.mode === 'computer' ? game.setup.humanColor : turnAt(game);
      dispatch({ type: 'resign', color, at: Date.now() });
    },
    offerDraw() {
      if (!game || game.setup.mode !== 'computer') return false;
      // The computer agrees when it thinks it stands worse, or when a long game has gone nowhere.
      const own = game.setup.humanColor === 0 ? -lastScore.current : lastScore.current;
      const agrees = own <= -80 || (Math.abs(own) <= 25 && game.moves.length >= 60);
      if (agrees) dispatch({ type: 'agree-draw', at: Date.now() });
      return agrees;
    },
    agreeDraw() {
      dispatch({ type: 'agree-draw', at: Date.now() });
    },
    view(ply) {
      dispatch({ type: 'view', ply });
    },
    askHint() {
      if (!game || !position || game.result) return;
      engine
        .analyse(
          game.setup.startFen,
          game.moves.map((m) => m.uci),
          () => {},
          12,
          800,
        )
        .then(({ best }) => {
          const from = parseSquare(best.slice(0, 2));
          const to = parseSquare(best.slice(2, 4));
          if (from !== null && to !== null && fromUci(position.clone(), best)) setHint({ from, to, tone: 'hint' });
        })
        .catch(() => {});
    },
    canTakeback:
      !!game &&
      !game.result &&
      game.moves.length > 0 &&
      !(game.setup.mode === 'computer' && game.moves.length < 2 && turnAt(game) !== game.setup.humanColor),
  };

  return <GameContext.Provider value={api}>{children}</GameContext.Provider>;
}

export function useGame(): GameApi {
  const api = useContext(GameContext);
  if (!api) throw new Error('useGame outside GameProvider');
  return api;
}
