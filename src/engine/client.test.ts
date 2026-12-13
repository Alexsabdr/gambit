import { describe, expect, it } from 'vitest';
import { EngineCancelled, EngineClient } from './client';
import type { EngineRequest, EngineResponse } from './protocol';

/** A fake worker that answers like the real one, so the client's bookkeeping is tested without threads. */
class FakeWorker {
  onmessage: ((e: MessageEvent<EngineResponse>) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  terminated = false;
  received: EngineRequest[] = [];

  postMessage(request: EngineRequest) {
    this.received.push(request);
  }

  reply(message: EngineResponse) {
    this.onmessage?.({ data: message } as MessageEvent<EngineResponse>);
  }

  terminate() {
    this.terminated = true;
  }
}

describe('EngineClient', () => {
  it('passes progress and resolves with the best move', async () => {
    const worker = new FakeWorker();
    const client = new EngineClient(() => worker as unknown as Worker);
    const depths: number[] = [];
    const answer = client.bestMove('fen', [], 5, (info) => depths.push(info.depth));
    const { id } = worker.received[0];
    worker.reply({ id, kind: 'info', depth: 3, score: 20, pv: ['e2e4'], nodes: 100, timeMs: 5 });
    worker.reply({ id, kind: 'done', best: 'e2e4', score: 20 });
    await expect(answer).resolves.toEqual({ best: 'e2e4', score: 20 });
    expect(depths).toEqual([3]);
  });

  it('cancels the running search when a new one starts', async () => {
    const workers: FakeWorker[] = [];
    const client = new EngineClient(() => {
      workers.push(new FakeWorker());
      return workers.at(-1) as unknown as Worker;
    });
    const first = client.bestMove('fen', [], 5);
    const second = client.bestMove('fen', ['e2e4'], 5);
    await expect(first).rejects.toBeInstanceOf(EngineCancelled);
    expect(workers[0].terminated).toBe(true);
    const { id } = workers[1].received[0];
    workers[1].reply({ id, kind: 'done', best: 'e7e5', score: 0 });
    await expect(second).resolves.toMatchObject({ best: 'e7e5' });
  });

  it('turns an engine error into a rejection', async () => {
    const worker = new FakeWorker();
    const client = new EngineClient(() => worker as unknown as Worker);
    const answer = client.analyse('fen', [], () => {});
    worker.reply({ id: worker.received[0].id, kind: 'error', message: 'Illegal move e2e5' });
    await expect(answer).rejects.toThrow('Illegal move e2e5');
    expect(client.busy).toBe(false);
  });
});
