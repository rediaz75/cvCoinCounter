---
name: netlify-deploy
description: Pre-deploy and post-deploy checklist for publishing the static Coin Counter site to Netlify from the main branch (no build step). Use before pushing a release or when the live site misbehaves.
---

# Netlify deploy checklist

## Config (`netlify.toml`)
```toml
[build]
  publish = "."
  command = ""
[[headers]]
  for = "/js/vendor/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"
```

## Before pushing
- [ ] `node tests/smoke.mjs` passes locally (serves the repo root on a local port).
- [ ] All paths are relative (`js/worker.js`, not `/js/worker.js` from another origin).
- [ ] `js/vendor/opencv.js` is committed (self-hosted → no CDN outage risk).
- [ ] No console errors.

## Connect once (Netlify UI)
1. Add new site → Import from Git → GitHub → `rediaz75/cvCoinCounter`.
2. Branch: `main`. Build command: *(empty)*. Publish directory: `.`.
3. Deploy. Every push to `main` redeploys automatically.

## After deploy
- [ ] Open the URL in Chrome, DevTools console clean.
- [ ] "Try a sample" works; history survives refresh; Reset clears it.
- [ ] Application → IndexedDB shows `coin-counter-db / runs`.
