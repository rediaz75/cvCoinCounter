---
name: mat-cleanup
description: Checklist for allocating and freeing OpenCV.js cv.Mat / cv.MatVector objects in js/worker.js without leaking WebAssembly heap memory. Use whenever writing or reviewing OpenCV.js code.
---

# Mat cleanup checklist

OpenCV.js objects live in the Emscripten (WebAssembly) heap. JavaScript's
garbage collector **cannot** free them. Every one must be `.delete()`d.

## Pattern (always)
```js
let src = null, gray = null, circles = null;   // declare outside try
try {
  src = track(cv.matFromImageData(imageData));
  gray = track(new cv.Mat());
  circles = track(new cv.Mat());
  // ... work ...
} finally {
  release(src, gray, circles);                  // runs even if cv throws
}
```
- `track()` increments `matsAlive`; `release()` deletes non-null Mats and decrements it.
- The worker reports `matsAlive` with every result; it must be **0** after each run.

## Checklist
- [ ] Every `new cv.Mat`, `new cv.MatVector`, `cv.matFromImageData`, `cv.imread`,
      `mat.roi()`, `mat.clone()` result is wrapped in `track()`.
- [ ] Variables are declared before `try` and initialised to `null`.
- [ ] `finally` releases every one of them.
- [ ] `cv.Point`, `cv.Scalar`, `cv.Size` are plain JS objects — no delete needed.
- [ ] `matVector.get(i)` returns a **new** Mat → delete it too.
- [ ] Never return a Mat out of the worker — copy to `ImageData` first.

## Review grep
```bash
grep -nE "new cv\.|matFromImageData|\.clone\(|\.roi\(" js/worker.js
grep -n "release(" js/worker.js
```
