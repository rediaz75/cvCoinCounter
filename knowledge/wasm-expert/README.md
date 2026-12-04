# WASM expert knowledge

## Loading OpenCV.js in a worker
```js
importScripts('vendor/opencv.js');           // path relative to the worker file
async function ready() {
  if (typeof cv.then === 'function' && !cv.Mat) {   // promise-style build
    const mod = await new Promise(res => cv.then(m => res(m)));
    self.cv = mod;
  } else if (!cv.Mat) {
    await new Promise(res => { cv.onRuntimeInitialized = res; });
  }
  postMessage({ type: 'ready' });
}
```
Gotcha: the Emscripten Module object itself has a `then` method. `await cv`
on it can loop forever in some builds because the resolved value is again a
thenable. Wrap it: `new Promise(res => cv.then(m => { delete m.then; res(m); }))`.

## Leak hunting
- Keep a counter: `track()` on create, `release()` on delete. Report it.
- Run the slider 100 times; `matsAlive` must stay 0 and
  `performance.memory` / DevTools Memory → the WASM heap size must stay flat.
- `cv.Mat` objects created by `MatVector.get(i)` are new wrappers → delete.

## Keep the UI responsive
- One request in flight; coalesce slider input to the newest params.
- Downscale before sending: 1000 px long side ≈ 4 MB RGBA; transfer, don't copy.

## Sources
- https://emscripten.org/docs/porting/connecting_cpp_and_javascript/embind.html#memory-management
- https://emscripten.org/docs/api_reference/module.html
- https://docs.opencv.org/4.x/d0/d84/tutorial_js_usage.html
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
- https://developer.mozilla.org/en-US/docs/WebAssembly/Concepts
- https://web.dev/articles/off-main-thread
