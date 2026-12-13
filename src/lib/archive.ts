import type { GameState } from '@/game/state';

/**
 * Finished games live in IndexedDB: unlike localStorage it is not limited to a few megabytes
 * and can be listed by date without reading every game.
 */
const DB = 'gambit';
const STORE = 'games';

export interface ArchivedGame {
  id: string;
  finishedAt: number;
  game: GameState;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: 'id' });
      store.createIndex('finishedAt', 'finishedAt');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = work(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(request.result);
        };
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export const archive = {
  save: (game: GameState, finishedAt = Date.now()) =>
    run('readwrite', (s) => s.put({ id: game.id, finishedAt, game } satisfies ArchivedGame)).then(() => undefined),

  /** Newest first. */
  list: () => run<ArchivedGame[]>('readonly', (s) => s.index('finishedAt').getAll()).then((all) => all.reverse()),

  get: (id: string) => run<ArchivedGame | undefined>('readonly', (s) => s.get(id)),

  remove: (id: string) => run('readwrite', (s) => s.delete(id)).then(() => undefined),
};
