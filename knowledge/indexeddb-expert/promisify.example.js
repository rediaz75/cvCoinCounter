// Turn IDBRequest / IDBTransaction events into promises.
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const txDone = tx => new Promise((res, rej) => {
  tx.oncomplete = () => res();
  tx.onerror = () => rej(tx.error);
  tx.onabort = () => rej(tx.error || new Error('transaction aborted'));
});
// const tx = db.transaction('runs', 'readwrite');
// const id = await req(tx.objectStore('runs').add(record)); await txDone(tx);
