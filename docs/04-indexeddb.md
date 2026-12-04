# 04 — IndexedDB design

## Why IndexedDB (not localStorage)
- localStorage is synchronous, string-only and ~5 MB. Our runs contain two JPEG
  images each → Blobs. IndexedDB stores Blobs natively via structured clone and
  is asynchronous.

## Schema
- Database `coin-counter-db`, version 1
- Object store `runs`, `keyPath: 'id'`, `autoIncrement: true`
- Index `timestamp` (non-unique) for newest-first listing
- Record: `{id, timestamp, imageBlob, annotatedBlob, count, total, params:{minRadius,maxRadius,param2}, coins:[{x,y,r,label,value}]}`

## When a run is saved
On the user's explicit **Save to history** and automatically for each new image
after the first detection — not on every slider tick (that would flood the DB).

## Reset app data
`resetDB()` → close our cached connection (otherwise `deleteDatabase` is
*blocked*) → `indexedDB.deleteDatabase('coin-counter-db')` → resolve on
`onsuccess`; `onblocked` is logged and still resolves once other tabs close.
UI then clears history, the result panel and revokes object URLs.

## Verifying in DevTools
Chrome DevTools → Application → Storage → IndexedDB → `coin-counter-db` → `runs`.
Blobs show as `Blob {size, type}`.

## Sources
- MDN — Using IndexedDB: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- MDN — `IDBFactory.deleteDatabase()`: https://developer.mozilla.org/en-US/docs/Web/API/IDBFactory/deleteDatabase
- MDN — `IDBOpenDBRequest: blocked` event: https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event
- MDN — `HTMLCanvasElement.toBlob()`: https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob
- Chrome DevTools — View and change IndexedDB data: https://developer.chrome.com/docs/devtools/storage/indexeddb
- web.dev — Work with IndexedDB: https://web.dev/articles/indexeddb
