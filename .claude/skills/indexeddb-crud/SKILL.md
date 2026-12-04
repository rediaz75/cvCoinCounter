---
name: indexeddb-crud
description: How to read/write/delete records in the coin-counter-db IndexedDB database via js/db.js, including storing Blobs and resetting the database safely. Use whenever touching persistence.
---

# IndexedDB CRUD for coin-counter-db

- DB name `coin-counter-db`, version `1`, store `runs` (`keyPath: "id"`, `autoIncrement: true`), index `timestamp`.
- Always go through `js/db.js`; never call `indexedDB.open` elsewhere.

```js
import { addRun, listRuns, deleteRun, resetDB } from './db.js';
const id = await addRun({ timestamp: Date.now(), imageBlob, annotatedBlob, count, total, params, coins });
const runs = await listRuns();           // newest first
await deleteRun(id);
await resetDB();                          // closes connection, deleteDatabase, resolves when gone
```

## Rules
1. Writes resolve on `tx.oncomplete`; handle `tx.onerror` and `tx.onabort`.
2. Blobs are stored directly (structured clone). Make them with `canvas.toBlob(cb, 'image/jpeg', 0.85)`.
3. `onupgradeneeded` creates stores only if missing (`!db.objectStoreNames.contains`).
4. `resetDB`: close cached connection → `deleteDatabase` → handle `onblocked` → reset cached promise.
5. Revoke thumbnail object URLs (`URL.revokeObjectURL`) when re-rendering the list.
6. Verify in Chrome DevTools → Application → Storage → IndexedDB.
