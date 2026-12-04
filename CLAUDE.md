# Coin Counter — Computer Vision Final Project (MDC)

Browser app that counts coins in a photo and estimates their total value.
Stack: **OpenCV.js (WebAssembly) in a Web Worker + IndexedDB**, plain HTML/CSS/JS, deployed on **Netlify**, code on GitHub (`main` branch only).

## How this project must be built
- Build everything by asking the **orchestrator** agent (`.claude/agents/orchestrator.md`). It delegates to the specialist agents and keeps a running log in `docs/orchestrator-log.md` of who did what. That log (or a summary in README.md) is graded.
- Push all work to `main`.

## Grading rubric (100 pts)
| Area | Full marks | Pts |
|---|---|---|
| Live app | Netlify URL opens in Chrome, works without errors | 20 |
| OpenCV.js | Real CV feature that fits the use case | 20 |
| WebAssembly | OpenCV.js runs in a Web Worker; no freezing; every `cv.Mat` deleted | 15 |
| IndexedDB | Results persist after refresh; **Reset app data** button works; visible in DevTools | 15 |
| Agent team | Orchestrator + OpenCV.js, WebAssembly, IndexedDB experts (plus sensible others), skills, models, personalities; built through orchestrator | 20 |
| Knowledge | `docs/` research folder + `knowledge/<agent>/` folders with real notes, sources, examples | 10 |

## Required repo structure
```
/                     index.html, resources.html, css/, js/, samples/
js/worker.js          loads OpenCV.js via importScripts, does ALL cv work
js/db.js              IndexedDB wrapper
docs/                 research notes + orchestrator-log.md
.claude/agents/       orchestrator, opencv-expert, wasm-expert, indexeddb-expert,
                      (+ netlify-deploy, qa-tester, ui-designer suggested)
.claude/skills/       e.g. mat-cleanup checklist, worker-messaging, netlify-deploy
knowledge/<agent>/    docs + code examples for each agent
README.md             live URL, how it works, orchestrator summary
netlify.toml
```

## App features
1. **Input:** upload photo, take photo (file input with `capture`), or **"Try a sample"** (bundled images in `samples/` so graders don't need coins). Light, plain background; coins not overlapping.
2. **Detection (worker):** grayscale → GaussianBlur/medianBlur → `cv.HoughCircles`. Draw a numbered circle on each coin.
3. **Sliders** for minRadius, maxRadius, param2 (sensitivity). Reprocess live while dragging — shows the UI never freezes. Show a "processing…" indicator and keep a CSS animation running to prove responsiveness.
4. **Classification (best effort):** classify US coins by radius relative to the largest coin (or k-means on radii). Show count + estimated total, labeled "estimate".
5. **History (IndexedDB):** each run saves `{id, timestamp, imageBlob, annotatedBlob, count, total, params}`. History list survives refresh. **Reset app data** button deletes the database and clears the UI.
6. **Resources page:** OpenCV.js docs, MDN Web Workers, MDN IndexedDB, Netlify docs, the GitHub repo, the course guide.

## Technical rules
- Load OpenCV.js **only inside the worker**; wait for `cv.onRuntimeInitialized` (or the promise form), then post `{type:"ready"}` to the page. Disable buttons until ready.
- Send pixels to the worker as `ImageData` (transfer the buffer); return the annotated `ImageData` + results.
- **Every `cv.Mat` / `cv.MatVector` is deleted** in a `try/finally`. Add a debug counter or comment noting each delete.
- Serve OpenCV.js from a pinned URL (e.g. docs.opencv.org/4.x/opencv.js) or self-host it in the repo for reliability on Netlify.
- No build step needed; Netlify publishes the repo root. Test in Chrome with DevTools console clean.

## Suggested agent personalities/models
- orchestrator — calm project manager, plans and delegates, writes the log (strongest model)
- opencv-expert — precise CV engineer, owns worker.js detection
- wasm-expert — performance/memory hawk, owns worker loading + Mat cleanup
- indexeddb-expert — careful data steward, owns db.js + Reset
- netlify-deploy — DevOps, owns netlify.toml + deploy checks (lighter model)
- qa-tester — skeptical tester, checks rubric item by item (lighter model)
- ui-designer — clean, accessible front end

## First prompt to give Claude Code
> @orchestrator Read CLAUDE.md. Set up the agent team in .claude/agents, the skills in .claude/skills, and the docs/ and knowledge/ folders with real research notes and sources. Then build the Coin Counter app step by step, delegating to the right expert, logging who did what in docs/orchestrator-log.md, and pushing to main after each working milestone.
