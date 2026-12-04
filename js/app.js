/* Coin Counter — page script (owner: ui-designer; protocol by wasm-expert).
 * The page never touches OpenCV. It draws the photo, sends pixels to the
 * worker, shows results and talks to IndexedDB through db.js.
 */
import { addRun, listRuns, getRun, deleteRun, resetDB } from './db.js';

const MAX_SIDE = 1000; // photos are downscaled so the long side is at most this
const $ = (id) => document.getElementById(id);

const el = {
  fileInput: $('file-input'), cameraInput: $('camera-input'),
  uploadLabel: $('upload-label'), cameraLabel: $('camera-label'),
  sampleSelect: $('sample-select'), sampleBtn: $('sample-btn'),
  saveBtn: $('save-btn'), resetBtn: $('reset-btn'),
  sliders: { minRadius: $('minRadius'), maxRadius: $('maxRadius'), param2: $('param2') },
  status: $('status'), statusText: $('status-text'), spinner: $('spinner'),
  busyOverlay: $('busy-overlay'), placeholder: $('placeholder'),
  canvas: $('output'), count: $('count'), total: $('total'),
  breakdown: $('breakdown'), timing: $('timing'), mats: $('mats'), cvVersion: $('cv-version'),
  historyList: $('history-list'), historyEmpty: $('history-empty'), historyCount: $('history-count'),
  fps: $('fps'),
};

const state = {
  ready: false,
  master: null,          // ImageData of the current (downscaled) photo — never transferred
  sourceCanvas: document.createElement('canvas'),
  imageToken: 0,         // changes when a new photo is loaded
  loadToken: 0,          // cancels a photo load that Reset (or a newer load) overtook
  autoSave: false,       // save the first result of a newly loaded photo
  last: null,            // last result shown
  busy: false,
  pending: false,        // slider moved while busy: run again with the newest values
  reqId: 0,
  historyUrls: [],
};

/* ---------------- FPS meter: proves the main thread stays free ---------------- */
{
  let frames = 0, last = performance.now();
  const tick = (now) => {
    frames++;
    if (now - last >= 500) {
      el.fps.textContent = `${Math.round((frames * 1000) / (now - last))} fps`;
      frames = 0; last = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---------------- Worker ---------------- */
const worker = new Worker('js/worker.js');

worker.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case 'status':
      setStatus(msg.text, true);
      break;
    case 'ready':
      state.ready = true;
      el.cvVersion.textContent = `OpenCV ${msg.version} (WASM, in worker)`;
      setControlsEnabled(true);
      setStatus('Ready. Pick a photo or try a sample.');
      break;
    case 'result':
      onResult(msg);
      break;
    case 'error':
      state.busy = false;
      showBusy(false);
      setStatus('Error: ' + msg.message, false, true);
      console.warn('Worker error:', msg.message);
      if (state.pending) { state.pending = false; requestProcess(); }
      break;
  }
};
worker.onerror = (e) => {
  setStatus('The worker failed to start: ' + (e.message || 'unknown error'), false, true);
};

function currentParams() {
  return {
    minRadius: +el.sliders.minRadius.value,
    maxRadius: +el.sliders.maxRadius.value,
    param2: +el.sliders.param2.value,
  };
}

/** Send the current photo to the worker; at most one request in flight. */
function requestProcess() {
  if (!state.ready || !state.master) return;
  if (state.busy) { state.pending = true; return; }
  state.busy = true;
  showBusy(true);
  const { width, height, data } = state.master;
  const copy = new ImageData(new Uint8ClampedArray(data), width, height); // master stays intact
  const id = ++state.reqId;
  worker.postMessage(
    { type: 'process', id, token: state.imageToken, imageData: copy, params: currentParams() },
    [copy.data.buffer] // transfer: no second copy of the pixels
  );
  state.inflightToken = state.imageToken;
}

function onResult(msg) {
  state.busy = false;
  if (!state.master) { // app was reset while this was processing
    state.pending = false;
    showBusy(false);
    return;
  }
  const stale = state.inflightToken !== state.imageToken;
  if (state.pending || stale) {
    state.pending = false;
    if (!stale) draw(msg); // show the intermediate frame while dragging
    requestProcess();
    return;
  }
  showBusy(false);
  draw(msg);
  setStatus(`Found ${plural(msg.count, 'coin')} in ${msg.ms} ms.`);
  if (state.autoSave) {
    state.autoSave = false;
    saveCurrent();
  }
}

function draw(msg) {
  const { imageData } = msg;
  el.canvas.width = imageData.width;
  el.canvas.height = imageData.height;
  el.canvas.getContext('2d').putImageData(imageData, 0, 0);
  el.canvas.classList.remove('empty');
  el.placeholder.hidden = true;
  el.count.textContent = msg.count;
  el.total.textContent = money(msg.total);
  el.timing.textContent = `${msg.ms} ms · ${imageData.width}×${imageData.height}`;
  el.mats.textContent = `${msg.matsAlive} alive (${msg.matsCreatedTotal} created & deleted so far)`;
  el.mats.style.color = msg.matsAlive === 0 ? 'var(--ok)' : 'var(--danger)';
  el.breakdown.replaceChildren(...msg.coins.map((c) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${c.n}</td><td>${c.houghR} → ${c.r}</td>` +
      `<td><span class="swatch" style="background:${c.copper ? '#b4683e' : '#c4c6ca'}"></span>${c.copper ? 'copper' : 'silver'}</td>` +
      `<td>${c.label}</td><td>${money(c.value)}</td>`;
    return tr;
  }));
  state.last = { count: msg.count, total: msg.total, coins: msg.coins, params: currentParams(), token: state.imageToken };
}

/* ---------------- Loading photos ---------------- */
async function loadBlob(blob, { params = null, autoSave = true, label = 'photo' } = {}) {
  const loadToken = ++state.loadToken;
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch (err) {
    setStatus(`Could not read that image (${err.message}).`, false, true);
    return;
  }
  if (loadToken !== state.loadToken) { bitmap.close(); return; } // overtaken by Reset or a newer photo
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
  const c = state.sourceCanvas;
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  state.master = ctx.getImageData(0, 0, w, h);
  state.imageToken++;
  state.autoSave = autoSave;
  setSliders(params || suggestParams(w, h));
  setStatus(`Loaded ${label} (${w}×${h}). Detecting…`, true);
  requestProcess();
}

/** Starting radii based on image size; the user tunes from here. */
function suggestParams(w, h) {
  const m = Math.min(w, h);
  return { minRadius: Math.max(5, Math.round(m * 0.02)), maxRadius: Math.round(m * 0.2), param2: 30 };
}

function setSliders(p) {
  for (const k of Object.keys(el.sliders)) {
    el.sliders[k].value = p[k];
    $(`${k}-out`).textContent = el.sliders[k].value;
  }
}

el.fileInput.addEventListener('change', () => {
  const f = el.fileInput.files[0];
  if (f) loadBlob(f, { label: f.name });
  el.fileInput.value = '';
});
el.cameraInput.addEventListener('change', () => {
  const f = el.cameraInput.files[0];
  if (f) loadBlob(f, { label: 'camera photo' });
  el.cameraInput.value = '';
});
el.sampleBtn.addEventListener('click', async () => {
  const url = el.sampleSelect.value;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await loadBlob(await res.blob(), { label: url.split('/').pop() });
  } catch (err) {
    setStatus(`Could not load sample: ${err.message}`, false, true);
  }
});

for (const [k, input] of Object.entries(el.sliders)) {
  input.addEventListener('input', () => {
    // keep min < max
    if (k === 'minRadius' && +input.value >= +el.sliders.maxRadius.value) el.sliders.maxRadius.value = +input.value + 1;
    if (k === 'maxRadius' && +input.value <= +el.sliders.minRadius.value) el.sliders.minRadius.value = +input.value - 1;
    for (const kk of Object.keys(el.sliders)) $(`${kk}-out`).textContent = el.sliders[kk].value;
    requestProcess();
  });
}

/* ---------------- History (IndexedDB) ---------------- */
const toBlob = (canvas) => new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.85));

async function saveCurrent() {
  const last = state.last; // snapshot: Reset may clear state.last while we await
  if (!last || !state.master) { setStatus('Run a detection first, then save.'); return; }
  if (state.busy || last.token !== state.imageToken) { setStatus('Still processing. Save again when the result appears.'); return; }
  try {
    const [imageBlob, annotatedBlob] = await Promise.all([toBlob(state.sourceCanvas), toBlob(el.canvas)]);
    await addRun({
      timestamp: Date.now(),
      imageBlob, annotatedBlob,
      count: last.count,
      total: last.total,
      params: last.params,
      coins: last.coins,
    });
    setStatus(`Saved: ${plural(last.count, 'coin')}, ${money(last.total)} (estimate).`);
    await renderHistory();
  } catch (err) {
    setStatus('Could not save to IndexedDB: ' + err.message, false, true);
  }
}
el.saveBtn.addEventListener('click', saveCurrent);

async function renderHistory() {
  state.historyUrls.forEach((u) => URL.revokeObjectURL(u));
  state.historyUrls = [];
  let runs = [];
  try {
    runs = await listRuns();
  } catch (err) {
    setStatus('Could not read history: ' + err.message, false, true);
  }
  el.historyList.replaceChildren(...runs.map(historyItem));
  el.historyEmpty.hidden = runs.length > 0;
  el.historyCount.textContent = runs.length ? `${runs.length} saved run${runs.length === 1 ? '' : 's'}` : '';
}

function historyItem(run) {
  const li = document.createElement('li');
  li.className = 'history-item';
  const url = URL.createObjectURL(run.annotatedBlob);
  state.historyUrls.push(url);
  const img = document.createElement('img');
  img.src = url;
  img.alt = `Run ${run.id}: ${run.count} coins detected`;
  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.innerHTML = `<strong>${plural(run.count, 'coin')} · ${money(run.total)}</strong> <span class="hint">(est.)</span><br>` +
    `<span class="hint">${new Date(run.timestamp).toLocaleString()}</span><br>` +
    `<span class="hint mono">r ${run.params.minRadius}–${run.params.maxRadius}, p2 ${run.params.param2}</span>`;
  const actions = document.createElement('div');
  actions.className = 'actions';
  const open = button('Open', async () => {
    const r = await getRun(run.id);
    if (r) loadBlob(r.imageBlob, { params: r.params, autoSave: false, label: `saved run #${r.id}` });
  });
  const del = button('Delete', async () => { await deleteRun(run.id); renderHistory(); });
  del.classList.add('danger');
  open.disabled = !state.ready;
  actions.append(open, del);
  li.append(img, meta, actions);
  return li;
}

el.resetBtn.addEventListener('click', async () => {
  if (!confirm('Delete all saved runs and reset the app?')) return;
  try {
    await resetDB();
    state.historyUrls.forEach((u) => URL.revokeObjectURL(u));
    state.historyUrls = [];
    el.historyList.replaceChildren();
    el.historyEmpty.hidden = false;
    el.historyCount.textContent = '';
    // clear the current result too
    state.master = null; state.last = null; state.autoSave = false; state.imageToken++; state.loadToken++;
    showBusy(false);
    el.canvas.classList.add('empty');
    el.placeholder.hidden = false;
    el.count.textContent = '0';
    el.total.textContent = money(0);
    el.breakdown.replaceChildren();
    setStatus('App data deleted (IndexedDB database removed).');
  } catch (err) {
    setStatus('Reset failed: ' + err.message, false, true);
  }
});

/* ---------------- helpers ---------------- */
function button(text, onClick) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'btn'; b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}
function plural(n, word) { return `${n} ${word}${n === 1 ? '' : 's'}`; }
function money(v) { return `$${(+v).toFixed(2)}`; }
function setStatus(text, spinning = false, error = false) {
  el.statusText.textContent = text;
  el.spinner.hidden = !spinning;
  el.status.classList.toggle('error', error);
}
function showBusy(on) {
  el.busyOverlay.hidden = !on;
  el.spinner.hidden = !on;
}
function setControlsEnabled(on) {
  for (const x of [el.fileInput, el.cameraInput, el.sampleSelect, el.sampleBtn, el.saveBtn, el.resetBtn, ...Object.values(el.sliders)]) x.disabled = !on;
  el.uploadLabel.setAttribute('aria-disabled', String(!on));
  el.cameraLabel.setAttribute('aria-disabled', String(!on));
  el.historyList.querySelectorAll('button').forEach((b) => { b.disabled = !on; });
}

el.canvas.classList.add('empty');
renderHistory();
