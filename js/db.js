/* Coin Counter — IndexedDB wrapper (owner: indexeddb-expert).
 * See .claude/skills/indexeddb-crud and docs/04-indexeddb.md.
 *
 * DB  : coin-counter-db (v1)
 * Store: runs  { id (auto), timestamp, imageBlob, annotatedBlob, count, total, params, coins }
 * Index: timestamp
 */
export const DB_NAME = 'coin-counter-db';
export const DB_VERSION = 1;
export const STORE = 'runs';

let dbPromise = null;

const promisifyRequest = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

const txDone = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      // If another tab deletes/upgrades the DB, let go of our connection.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

/** Save a run; resolves with its new id once the transaction commits. */
export async function addRun(run) {
  const db = await openDB();
  const tx = db.transaction(STORE, 'readwrite');
  const id = await promisifyRequest(tx.objectStore(STORE).add(run));
  await txDone(tx);
  return id;
}

/** All runs, newest first. */
export async function listRuns() {
  const db = await openDB();
  const tx = db.transaction(STORE, 'readonly');
  const runs = await promisifyRequest(tx.objectStore(STORE).index('timestamp').getAll());
  return runs.reverse();
}

export async function getRun(id) {
  const db = await openDB();
  return promisifyRequest(db.transaction(STORE, 'readonly').objectStore(STORE).get(id));
}

export async function deleteRun(id) {
  const db = await openDB();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).delete(id);
  await txDone(tx);
}

/** Delete the whole database (Reset app data). */
export async function resetDB() {
  if (dbPromise) {
    try {
      (await dbPromise).close(); // otherwise deleteDatabase is blocked by our own connection
    } catch (_) { /* open had failed; nothing to close */ }
    dbPromise = null;
  }
  await new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => console.warn('Reset waiting: close other Coin Counter tabs to finish deleting the database.');
  });
}
