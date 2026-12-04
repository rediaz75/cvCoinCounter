---
name: worker-messaging
description: Message protocol between js/app.js (page) and js/worker.js (OpenCV.js worker): message types, transferable ImageData buffers, and coalescing rapid slider updates. Use when changing either side of the postMessage boundary.
---

# Worker messaging

## Page → worker
| type | payload |
|---|---|
| `process` | `{ id, imageData, params:{minRadius,maxRadius,param2,blur} }` — transfer `[imageData.data.buffer]` |

## Worker → page
| type | payload |
|---|---|
| `status` | `{ text }` — loading progress |
| `ready` | `{ version }` — OpenCV runtime initialised |
| `result` | `{ id, imageData, coins:[{x,y,r,label,value}], count, total, ms, matsAlive }` — transfer the buffer |
| `error` | `{ id, message }` |

## Rules
1. Buttons stay `disabled` until `ready` arrives.
2. **Transfer, don't copy**: `worker.postMessage(msg, [imageData.data.buffer])`.
   After transfer the page's copy is detached — make a fresh `ImageData` per request
   (`ctx.getImageData` each time, or `new ImageData(new Uint8ClampedArray(orig.data), w, h)`).
3. **Coalesce slider input**: keep at most one request in flight. If the user
   moves a slider while busy, remember only the latest params; send it when the
   current `result` arrives. This keeps the UI responsive and avoids a backlog.
4. Each request has an incrementing `id`; ignore results whose id is stale.
5. Wrap the worker's handler in `try/catch` and always post `error` on failure,
   otherwise the page waits forever.
