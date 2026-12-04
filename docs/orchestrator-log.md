# Orchestrator log

Running record of who did what while building the Coin Counter. Each entry
names the agent (from `.claude/agents/`) that owned the milestone, the brief it
worked from, and how the result was checked.

> **How the team was run:** the whole build happened in one Claude Code
> session started with `@orchestrator`. The orchestrator planned each
> milestone, wrote a brief, and handed it to the owning specialist. Specialists
> worked under their own agent definition and skills (`.claude/agents/*.md`,
> `.claude/skills/*/SKILL.md`). The QA passes were run as separate subagents
> so their review was independent of the code author.

---

### M1 — Agent team and skills  (2026-12-04)
- **Owner:** orchestrator
- **Brief:** create the team from `CLAUDE.md`: orchestrator, opencv-expert,
  wasm-expert, indexeddb-expert, plus ui-designer, netlify-deploy, qa-tester.
  Each gets a personality, a model, tools, owned files and rules. Write the
  skills they share.
- **Result:** `.claude/agents/` (7 agents) and `.claude/skills/` (mat-cleanup,
  worker-messaging, indexeddb-crud, coin-classification, netlify-deploy).
- **Models:** orchestrator → opus (planning/review); opencv, wasm, indexeddb,
  ui → sonnet (coding); netlify-deploy, qa-tester → haiku (checklists).
- **Decision:** docs.opencv.org is not reachable from the build sandbox, and a
  CDN outage would break the grade, so OpenCV.js 4.10.0 is **self-hosted** at
  `js/vendor/opencv.js` (taken from the `@techstark/opencv-js@4.10.0-release.1`
  npm package, which ships the official Emscripten build).

### M2 — Research: `docs/` and `knowledge/<agent>/`  (2026-12-04)
- **Owner:** each specialist wrote its own `knowledge/<agent>/` folder; the
  orchestrator wrote the `docs/` index and cross-cutting notes.
- **Brief:** before coding, collect the primary sources each role needs
  (OpenCV docs, Emscripten embind, MDN workers/IndexedDB, US Mint specs,
  Netlify docs) and turn them into notes with runnable examples.
- **Result:** `docs/01…06` and `knowledge/{orchestrator,opencv-expert,wasm-expert,indexeddb-expert,ui-designer,netlify-deploy,qa-tester}/`.
- **Key findings that shaped the design:**
  - opencv-expert: HoughCircles over contours (handles uneven light, few params); `minDist = 1.5·minRadius`.
  - wasm-expert: the Emscripten Module is a *thenable*, so a naive `await cv` can hang; wrap it.
  - indexeddb-expert: close our own connection before `deleteDatabase`, or Reset is *blocked*.
  - opencv-expert: dime and penny are only 6 % apart, so the total must be labelled an estimate.

### M3 — Worker + OpenCV.js loading  (2026-12-04)
- **Delegated to:** wasm-expert
- **Brief:** `js/worker.js` loads `vendor/opencv.js` via `importScripts`, posts
  `status` while loading and `ready` when the runtime is up. Every Mat goes
  through `track()`/`release()`; `matsAlive` comes back with each result.
- **Problem found:** the first smoke test timed out. The worker never became
  ready, and Playwright couldn't even evaluate inside it (the thread was
  spinning). A minimal reproduction showed that `onRuntimeInitialized` fired
  after about 360 ms, so the runtime was fine. The bug was in our wrapper: it
  *returned the Emscripten Module from a `.then()` callback*, and the Module has
  its own `then` method, so promise resolution looped forever.
- **Fix:** callback-based `onOpenCVReady()`. `cv` never goes into a Promise.
  The fix is documented in the worker and in `knowledge/wasm-expert/`.
- **Verified by:** `tests/smoke.mjs`: ready in about 350–400 ms after download.

### M4 — Detection pipeline + sliders  (2026-12-04)
- **Delegated to:** opencv-expert (pipeline), ui-designer (sliders, overlay), wasm-expert (coalescing)
- **Brief:** gray → medianBlur → GaussianBlur → HoughCircles; numbered circles;
  three sliders reprocess live with at most one request in flight.
- **Problem found:** sample-1 found 5/6 coins and sample-3 found 3/4. The light
  silver coin on white paper was missed. Hershey fonts drew "¢" as "??".
- **Fix:** tuning grid over param1 {100, 80, 60, 50, 40} × param2 {20, 25, 30} ×
  blur (table in `docs/02-opencvjs-hough-circles.md`). param1 = 60 finds 19/19
  and is stable for p2 between 25 and 30. Labels changed to ASCII (`25c`).
- **Verified by:** smoke test: all counts correct; 48 animation frames painted
  during a slider storm; `matsAlive` = 0 after 64 Mats created.

### M5 — Classification + totals  (2026-12-04)
- **Delegated to:** opencv-expert
- **Problem found:** sample-2 total was $1.58 instead of $0.83. Hough radii were
  inflated by drop shadows (a 42.5 px quarter measured as 46.6 px), so "largest
  coin = dollar" fit best.
- **Fix:** (1) `refineCircle()` uses a 72-ray radial edge profile and a robust
  Kasa circle fit, so radii are now within about 2 % of ground truth; (2)
  classification tries every coin as the scale anchor and adds a rarity
  penalty for $1 and 50c coins; (3) a copper colour gate for pennies.
- **Verified by:** all three sample totals match ground truth ($0.67, $0.83, $0.41).

### M6 — IndexedDB history + Reset  (2026-12-04)
- **Delegated to:** indexeddb-expert
- **Result:** `js/db.js` (`openDB`, `addRun`, `listRuns`, `getRun`, `deleteRun`,
  `resetDB`). The first result for each new photo is auto-saved, and
  **Save to history** saves after tuning. History cards (open/delete) revoke
  their object URLs when re-rendered.
- **Reset:** closes the cached connection, then `deleteDatabase`. The UI does
  *not* reopen the DB afterwards, so DevTools really shows it gone.
- **Verified by:** smoke test: 3 runs survive a reload; after Reset,
  `indexedDB.databases()` no longer lists `coin-counter-db`; still empty after reload.

### M7 — Resources page, Netlify config, README  (2026-12-04)
- **Delegated to:** ui-designer (resources.html), netlify-deploy (netlify.toml, vendor README), orchestrator (README)
- **Result:** `resources.html` (OpenCV.js, MDN Workers/IndexedDB, Netlify, repo,
  course guide), `netlify.toml` (publish ".", immutable cache for `/js/vendor/*`).
- **Open item for the human:** connect the repo in the Netlify UI (the build
  sandbox has no Netlify credentials), then put the URL in README.md.

### M8 — Independent QA pass  (2026-12-04)
- **Delegated to:** qa-tester. It ran as a separate subagent on the lighter
  model, was read-only, and was told to assume things were broken.
- **Its findings:** 18/18 smoke checks passed. Every Mat goes through
  `track()`/`release()` in `finally`, and OpenCV is only loaded in the worker.
  Edge images were fine (blank → 0 coins, tiny, tall portrait; 0 Mats alive).
  It reported 7 issues in `js/app.js`/`js/worker.js`:
  1. Reset during Save's `await toBlob` → null `state.last` error.
  2. Reset while busy could leave the "processing…" overlay on.
  3. A photo load in progress could repopulate the UI after Reset.
  4. Save with no result failed silently.
  5. Save while a new photo was processing could mix the new photo with the old result.
  6. "1 coins" grammar.
  7. The worker computes requests that are already stale (nit).
- **Orchestrator decision:** 1–6 fixed by the ui-designer/indexeddb-expert
  roles: snapshot `state.last`, a `loadToken` that cancels overtaken loads,
  Reset hides the overlay, Save is refused with a message when there is no
  result or one is pending, and a `plural()` helper. 7 is *not* fixed: the page
  already keeps at most one request in flight, so at most one stale run (about
  100 ms) is wasted.
- **Verified by:** smoke test 18/18 again after the fixes.

### M9 — Deployed; new default detection settings  (2026-12-04)
- **Live URL:** https://cvcoins.netlify.app/ (the human connected Netlify; added to README).
- **Request (human):** default sliders min radius 16 px, max radius 65 px, sensitivity (param2) 40.
- **Delegated to:** ui-designer. Initial values are now in `index.html`, and
  `DEFAULT_PARAMS` in `js/app.js` applies them to every newly loaded photo. This
  replaces the old size-based `suggestParams()`, which would have overwritten
  the requested values.
- **QA note:** smoke test 16/18. sample-1 and sample-2 are still exact, but
  sample-3's quarter (radius about 66–67 px) is larger than the new 65 px
  maximum, so it finds 3/4 coins and $0.16 instead of $0.41. Raising Max
  radius to about 75 fixes it in the UI. Flagged to the human for a decision.

### M10 — Default Max radius raised to 75  (2026-12-04)
- **Request (human):** chose option 2 from M9 and raised the default Max radius from 65 to 75.
- **Delegated to:** ui-designer (`index.html`, `DEFAULT_PARAMS` in `js/app.js`).
- **Defaults now:** min radius 16, max radius 75, param2 40.
- **Verified by:** smoke test 18/18. All three samples match ground truth again.
