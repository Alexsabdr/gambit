import type { EngineInfo, EngineRequest, EngineResponse, SearchRequest } from './protocol';

type Pending = {
  resolve: (result: { best: string; score: number }) => void;
  reject: (error: Error) => void;
  onInfo?: (info: EngineInfo) => void;
};

type Spawn = () => Worker;

const spawnWorker: Spawn = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

export class EngineCancelled extends Error {
  constructor() {
    super('Engine search cancelled');
  }
}

/**
 * Promise-shaped access to the worker. One search at a time: starting a new one cancels the old,
 * which is what the board wants (a takeback or a new game makes the old answer useless).
 */
export class EngineClient {
  private worker: Worker | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;

  constructor(private readonly spawn: Spawn = spawnWorker) {}

  private ensure(): Worker {
    if (this.worker) return this.worker;
    const worker = this.spawn();
    worker.onmessage = (event: MessageEvent<EngineResponse>) => this.receive(event.data);
    worker.onerror = (event) => {
      event.preventDefault();
      this.failAll(new Error(event.message || 'Engine worker failed'));
      this.worker?.terminate();
      this.worker = null;
    };
    this.worker = worker;
    return worker;
  }

  private receive(message: EngineResponse) {
    const pending = this.pending.get(message.id);
    if (!pending) return;
    if (message.kind === 'info') {
      const { id: _id, kind: _kind, ...info } = message;
      pending.onInfo?.(info);
    } else {
      this.pending.delete(message.id);
      if (message.kind === 'done') pending.resolve({ best: message.best, score: message.score });
      else pending.reject(new Error(message.message));
    }
  }

  private failAll(error: Error) {
    this.pending.forEach((p) => p.reject(error));
    this.pending.clear();
  }

  private request(body: SearchRequest, onInfo?: (info: EngineInfo) => void) {
    this.cancel();
    const id = this.nextId++;
    const worker = this.ensure();
    return new Promise<{ best: string; score: number }>((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onInfo });
      worker.postMessage({ ...body, id } satisfies EngineRequest);
    });
  }

  bestMove(fen: string, moves: string[], level: number, onInfo?: (info: EngineInfo) => void) {
    return this.request({ kind: 'move', fen, moves, level }, onInfo);
  }

  analyse(fen: string, moves: string[], onInfo: (info: EngineInfo) => void, depth = 30, timeMs = 20_000) {
    return this.request({ kind: 'analyse', fen, moves, depth, timeMs }, onInfo);
  }

  /** Stops whatever is running. The worker is dropped; the next request starts a fresh one. */
  cancel() {
    if (this.pending.size === 0) return;
    this.failAll(new EngineCancelled());
    this.worker?.terminate();
    this.worker = null;
  }

  newGame() {
    this.cancel();
    this.worker?.postMessage({ id: 0, kind: 'new-game' } satisfies EngineRequest);
  }

  dispose() {
    this.cancel();
    this.worker?.terminate();
    this.worker = null;
  }

  get busy(): boolean {
    return this.pending.size > 0;
  }
}
