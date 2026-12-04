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
