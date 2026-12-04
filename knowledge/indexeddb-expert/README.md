# IndexedDB expert knowledge

## Lifecycle
`indexedDB.open(name, version)` → `upgradeneeded` (create stores/indexes, only
here) → `success` (db handle). A version bump triggers `upgradeneeded` again;
other open connections get `versionchange` and should `close()`.

## Transactions
- `db.transaction('runs', 'readwrite')`; transactions auto-commit when no
  requests are pending at the end of a task — don't `await` unrelated promises
  in the middle of one.
- Resolve writes on `tx.oncomplete` (data is durable), not on `request.onsuccess`.

## Deleting the database
- `indexedDB.deleteDatabase(name)` waits until all connections close; our own
  cached connection must be closed first or the request fires `blocked`.
- Listening for `versionchange` on the db and closing makes other tabs cooperate.

## Blobs
Structured clone supports `Blob`/`File`, so `canvas.toBlob()` output can be
stored directly. Display with `URL.createObjectURL(blob)`; revoke later.

## Sources
- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Basic_Terminology
- https://developer.mozilla.org/en-US/docs/Web/API/IDBFactory/deleteDatabase
- https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event
- https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static
- https://web.dev/articles/indexeddb
- https://developer.chrome.com/docs/devtools/storage/indexeddb
