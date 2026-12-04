/* Coin Counter — OpenCV.js worker.
 *
 * ALL computer-vision work happens here, off the main thread.
 *   - wasm-expert:   loading OpenCV.js, readiness handshake, Mat bookkeeping
 *   - opencv-expert: detectCoins() pipeline, classify(), annotation
 *
 * Protocol (see .claude/skills/worker-messaging):
 *   page -> worker  {type:'process', id, imageData, params}   (buffer transferred)
 *   worker -> page  {type:'status'|'ready'|'result'|'error', ...}
 */
'use strict';

/* ------------------------------------------------------------------ *
 * Loading OpenCV.js (wasm-expert)
 * ------------------------------------------------------------------ */
self.postMessage({ type: 'status', text: 'Downloading OpenCV.js (WebAssembly)…' });
importScripts('vendor/opencv.js'); // self-hosted OpenCV 4.10.0, relative to this file

let cv = null; // the initialised OpenCV module

// NOTE (wasm-expert): the Emscripten Module object has its own `then` method.
// Resolving a Promise with it, or returning it from a .then() callback, makes
// the Promise machinery call Module.then again and again: the worker spins
// forever and never becomes ready. So we never put `cv` into a Promise; we use
// a plain callback instead.
function onOpenCVReady(callback) {
  const mod = self.cv;
  if (!mod) throw new Error('opencv.js did not define cv');
  if (mod.Mat && mod.HoughCircles) return callback(mod);       // already initialised
  if (typeof mod.then === 'function' && !(mod instanceof Promise)) {
    mod.then((m) => { callback(m); });                         // Emscripten thenable, callback style
  } else if (mod instanceof Promise) {
    mod.then((m) => { callback(m); });                         // real Promise build (callback returns undefined)
  } else {
    mod.onRuntimeInitialized = () => callback(mod);            // classic build
  }
}

try {
  onOpenCVReady((mod) => {
    if (cv) return; // guard against a double callback
    cv = mod;
    self.postMessage({ type: 'ready', version: cvVersion() });
  });
} catch (err) {
  self.postMessage({ type: 'error', id: null, message: 'OpenCV failed to load: ' + err.message });
}

function cvVersion() {
  try {
    const m = /General configuration for OpenCV ([\d.]+)/.exec(cv.getBuildInformation());
    return m ? m[1] : '4.x';
  } catch (_) {
    return '4.x';
  }
}

/* ------------------------------------------------------------------ *
 * Mat bookkeeping (wasm-expert) — see .claude/skills/mat-cleanup
 * Every Mat goes through track() when created and release() in finally.
 * matsAlive is sent back with every result and must be 0.
 * ------------------------------------------------------------------ */
let matsAlive = 0;
let matsCreatedTotal = 0;
function track(mat) {
  matsAlive++;
  matsCreatedTotal++;
  return mat;
}
function release(...mats) {
  for (const m of mats) {
    if (m && !m.isDeleted()) {
      m.delete(); // frees WebAssembly heap memory
      matsAlive--;
    }
  }
}

/* ------------------------------------------------------------------ *
 * Detection (opencv-expert)
 * grayscale -> medianBlur -> GaussianBlur -> HoughCircles -> annotate
 * ------------------------------------------------------------------ */
function detectCoins(imageData, params) {
  const minRadius = Math.max(1, Math.round(params.minRadius));
  const maxRadius = Math.max(minRadius + 1, Math.round(params.maxRadius));
  const param2 = Math.max(1, Math.round(params.param2));
  const minDist = Math.max(10, minRadius * 1.5); // coins don't overlap

  let src = null, gray = null, blurred = null, circles = null;
  try {
    src = track(cv.matFromImageData(imageData)); // CV_8UC4 (RGBA)           -> delete #1
    gray = track(new cv.Mat());                  // CV_8UC1                  -> delete #2
    blurred = track(new cv.Mat());               // CV_8UC1                  -> delete #3
    circles = track(new cv.Mat());               // CV_32FC3, 1 x N (x,y,r)  -> delete #4

    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.medianBlur(gray, blurred, 5);                                   // kill JPEG speckle, keep edges
    cv.GaussianBlur(blurred, gray, new cv.Size(9, 9), 2, 2, cv.BORDER_DEFAULT); // smooth coin relief
    cv.HoughCircles(gray, circles, cv.HOUGH_GRADIENT,
      1,          // dp: accumulator at full resolution
      minDist,    // min distance between centres
      60,         // param1: upper Canny threshold. Tuned on samples/: 100 missed
                  // low-contrast silver coins on white paper; 60 finds all 19 with p2 25–30
      param2,     // param2: accumulator threshold (slider: lower = more circles)
      minRadius, maxRadius);

    // Hough radii are coarse and get pulled outward by drop shadows (up to ~10 %
    // on samples/), which breaks size-based classification. Refine each circle
    // with a radial edge profile + robust least-squares circle fit, using the
    // median-blurred grayscale pixels (read straight from the WASM heap).
    const found = [];
    for (let i = 0; i < circles.cols; i++) {
      const hough = { x: circles.data32F[i * 3], y: circles.data32F[i * 3 + 1], r: circles.data32F[i * 3 + 2] };
      const ref = refineCircle(blurred.data, blurred.cols, blurred.rows, hough);
      found.push({ ...ref, houghR: hough.r });
    }
    // Sort top-to-bottom, left-to-right so numbering reads naturally.
    const rowH = Math.max(1, ...found.map((c) => c.r)) * 2; // one 'row' = one coin height
    found.sort((a, b) => Math.round(a.y / rowH) - Math.round(b.y / rowH) || a.x - b.x);

    for (const c of found) c.copper = isCopper(imageData, c);
    const coins = classify(found);
    annotate(src, coins);

    // Copy pixels out of the WASM heap before src is deleted.
    const out = new ImageData(new Uint8ClampedArray(src.data), src.cols, src.rows);
    return { coins, out };
  } finally {
    release(src, gray, blurred, circles); // 4 creates, 4 deletes
  }
}

/* ------------------------------------------------------------------ *
 * Radius refinement (opencv-expert). Pure JS on a Uint8Array view of
 * the grayscale Mat: no extra Mats allocated.
 * For 72 rays from the Hough centre, find the first strong intensity edge
 * between 0.6r and 1.3r (the coin rim comes before the outer shadow edge),
 * then fit a circle to those edge points (Kasa fit) and drop outliers twice.
 * ------------------------------------------------------------------ */
function refineCircle(gray, w, h, c) {
  const at = (x, y) => gray[Math.min(h - 1, Math.max(0, y | 0)) * w + Math.min(w - 1, Math.max(0, x | 0))];
  let pts = [];
  const RAYS = 72;
  for (let k = 0; k < RAYS; k++) {
    const a = (2 * Math.PI * k) / RAYS, dx = Math.cos(a), dy = Math.sin(a);
    const prof = [];
    for (let rr = 0.6 * c.r; rr <= 1.3 * c.r; rr += 0.5) prof.push([rr, at(c.x + dx * rr, c.y + dy * rr)]);
    const grads = [];
    for (let i = 2; i < prof.length - 2; i++) grads.push([prof[i][0], Math.abs(prof[i + 2][1] - prof[i - 2][1])]);
    let mx = 0;
    for (const g of grads) mx = Math.max(mx, g[1]);
    if (mx < 8) continue; // no real edge on this ray
    for (let i = 1; i < grads.length - 1; i++) {
      const g = grads[i][1];
      if (g >= 0.5 * mx && g >= grads[i - 1][1] && g >= grads[i + 1][1]) {
        pts.push([c.x + dx * grads[i][0], c.y + dy * grads[i][0]]);
        break;
      }
    }
  }
  if (pts.length < 12) return c;
  let f = fitCircle(pts);
  for (let it = 0; it < 2; it++) {
    const res = pts.map(([x, y]) => Math.abs(Math.hypot(x - f.x, y - f.y) - f.r));
    const med = [...res].sort((a, b) => a - b)[res.length >> 1];
    const keep = pts.filter((_, i) => res[i] <= Math.max(1.5, 2.5 * med));
    if (keep.length < 12) break;
    pts = keep;
    f = fitCircle(pts);
  }
  // Sanity: if the fit wandered off, keep Hough's answer.
  if (!isFinite(f.r) || Math.abs(f.r - c.r) > 0.25 * c.r || Math.hypot(f.x - c.x, f.y - c.y) > 0.3 * c.r) return c;
  return f;
}

/** Algebraic (Kasa) least-squares circle fit: x²+y²+Ax+By+C=0. */
function fitCircle(pts) {
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
  for (const [x, y] of pts) {
    const z = x * x + y * y;
    sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z;
  }
  const M = [[sxx, sxy, sx, -sxz], [sxy, syy, sy, -syz], [sx, sy, pts.length, -sz]];
  for (let i = 0; i < 3; i++) { // Gauss-Jordan with partial pivoting
    let p = i;
    for (let k = i + 1; k < 3; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = 0; k < 3; k++) {
      if (k === i) continue;
      const f = M[k][i] / M[i][i];
      for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j];
    }
  }
  const A = M[0][3] / M[0][0], B = M[1][3] / M[1][1], C = M[2][3] / M[2][2];
  const x = -A / 2, y = -B / 2;
  return { x, y, r: Math.sqrt(x * x + y * y - C) };
}

/** Average colour in the inner 60 % of the coin: copper if clearly red-orange. */
function isCopper(imageData, c) {
  const { data, width, height } = imageData;
  const rr = c.r * 0.6;
  let r = 0, g = 0, b = 0, n = 0;
  const step = Math.max(1, Math.floor(rr / 12));
  for (let y = Math.max(0, Math.floor(c.y - rr)); y < Math.min(height, c.y + rr); y += step) {
    for (let x = Math.max(0, Math.floor(c.x - rr)); x < Math.min(width, c.x + rr); x += step) {
      if ((x - c.x) ** 2 + (y - c.y) ** 2 > rr * rr) continue;
      const i = (y * width + x) * 4;
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    }
  }
  if (!n) return false;
  r /= n; g /= n; b /= n;
  // Copper: red channel well above blue, and noticeably saturated.
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const sat = max ? (max - min) / max : 0;
  return r - b > 35 && sat > 0.22;
}

/* ------------------------------------------------------------------ *
 * Classification (opencv-expert) — see .claude/skills/coin-classification
 * Relative diameters (refined radii) + copper colour. Result is an ESTIMATE.
 * ------------------------------------------------------------------ */
const COINS = [
  { label: 'dime', short: '10c', value: 0.10, d: 17.91, copper: false },
  { label: 'penny', short: '1c', value: 0.01, d: 19.05, copper: true },
  { label: 'nickel', short: '5c', value: 0.05, d: 21.21, copper: false },
  { label: 'quarter', short: '25c', value: 0.25, d: 24.26, copper: false },
  { label: 'dollar', short: '$1', value: 1.00, d: 26.49, copper: false },
  { label: 'half dollar', short: '50c', value: 0.50, d: 30.61, copper: false },
];
// Dollar and half-dollar coins are rare in pocket change: small per-coin penalty.
const RARITY = { dollar: 0.004, 'half dollar': 0.004 };

function classify(found) {
  if (!found.length) return [];
  // No known scale, so test every hypothesis "coin i is type t". Each one
  // fixes a mm-per-pixel scale; label every coin with the nearest type of the
  // right colour and keep the hypothesis with the lowest mean squared
  // relative diameter error. Using every coin as an anchor (not only the
  // largest) means one badly measured coin can't throw off the whole photo.
  let best = null;
  for (const anchor of found) {
    for (const t of COINS) {
      if (t.copper !== anchor.copper) continue;
      const scale = t.d / (2 * anchor.r);
      let score = 0;
      const picks = found.map((c) => {
        const mm = 2 * c.r * scale;
        let pick = null, err = Infinity;
        for (const u of COINS) {
          if (u.copper !== c.copper) continue; // colour gate: copper -> penny only
          const e = Math.abs(mm - u.d) / u.d;
          if (e < err) { err = e; pick = u; }
        }
        score += err * err + (RARITY[pick.label] || 0);
        return pick;
      });
      score /= found.length;
      if (!best || score < best.score) best = { score, picks };
    }
  }
  return found.map((c, i) => ({
    n: i + 1,
    x: Math.round(c.x), y: Math.round(c.y), r: Math.round(c.r * 10) / 10,
    houghR: Math.round(c.houghR * 10) / 10,
    copper: c.copper,
    label: best.picks[i].label, short: best.picks[i].short, value: best.picks[i].value,
  }));
}

/* Draw numbered circles. Hershey fonts are ASCII only, so labels use '25c' not '25¢'.
 *  cv.Point/Size/Scalar are plain JS objects (no delete). */
function annotate(mat, coins) {
  const thick = Math.max(2, Math.round(mat.cols / 350));
  const font = cv.FONT_HERSHEY_SIMPLEX;
  for (const c of coins) {
    const center = new cv.Point(c.x, c.y);
    cv.circle(mat, center, Math.round(c.r), [0, 200, 90, 255], thick, cv.LINE_AA);
    cv.circle(mat, center, thick + 1, [220, 30, 30, 255], -1, cv.LINE_AA);
    const text = `${c.n} ${c.short}`;
    const fs = Math.max(0.5, c.r / 45);
    const org = new cv.Point(Math.round(c.x - c.r * 0.6), Math.round(c.y - c.r - 8));
    cv.putText(mat, text, org, font, fs, [0, 0, 0, 255], thick + 3, cv.LINE_AA);       // outline
    cv.putText(mat, text, org, font, fs, [255, 255, 255, 255], thick, cv.LINE_AA);     // fill
  }
}

/* ------------------------------------------------------------------ *
 * Message handler (wasm-expert)
 * ------------------------------------------------------------------ */
self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type !== 'process') return;
  if (!cv) {
    self.postMessage({ type: 'error', id: msg.id, message: 'OpenCV is not ready yet' });
    return;
  }
  const t0 = performance.now();
  try {
    const { coins, out } = detectCoins(msg.imageData, msg.params);
    const total = Math.round(coins.reduce((s, c) => s + c.value, 0) * 100) / 100;
    self.postMessage({
      type: 'result',
      id: msg.id,
      imageData: out,
      coins,
      count: coins.length,
      total,
      ms: Math.round(performance.now() - t0),
      matsAlive,          // must be 0 — proves every cv.Mat was deleted
      matsCreatedTotal,
    }, [out.data.buffer]); // transfer, don't copy
  } catch (err) {
    // OpenCV.js throws numeric pointers for C++ exceptions; translate them.
    let message = err && err.message ? err.message : String(err);
    if (typeof err === 'number' && cv.exceptionFromPtr) {
      try { message = cv.exceptionFromPtr(err).msg; } catch (_) { /* keep numeric */ }
    }
    self.postMessage({ type: 'error', id: msg.id, message, matsAlive });
  }
};
