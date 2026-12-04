# QA tester knowledge

## Automated smoke test
`tests/smoke.mjs` uses the pre-installed Playwright + Chromium:
1. Serve the repo root on a free port (Node `http`).
2. Open `index.html`, wait for the worker `ready` (buttons enabled).
3. Click **Try a sample**, wait for a result, assert count > 0.
4. Drag a slider; assert the rAF FPS counter keeps ticking during processing.
5. Reload; assert history still has the run (IndexedDB persistence).
6. Click **Reset app data**; assert history empty and DB deleted.
7. Fail on any `console.error` / `pageerror`.

Run: `node tests/smoke.mjs`

## Manual rubric pass
Open DevTools → Console (clean) → Application → IndexedDB → `coin-counter-db`.

## Sources
- Playwright — Library API: https://playwright.dev/docs/library
- Playwright — `page.on('console')`: https://playwright.dev/docs/api/class-page#page-event-console
- Chrome DevTools — Console: https://developer.chrome.com/docs/devtools/console
