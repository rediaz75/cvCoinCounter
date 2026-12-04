// Debug counter for live OpenCV.js objects (used in js/worker.js).
let matsAlive = 0;
function track(m) { matsAlive++; return m; }
function release(...mats) {
  for (const m of mats) {
    if (m && !m.isDeleted()) { m.delete(); matsAlive--; }
  }
}
// Usage
// let a = null; try { a = track(new cv.Mat()); ... } finally { release(a); }
// postMessage({ type: 'result', matsAlive }); // expect 0
