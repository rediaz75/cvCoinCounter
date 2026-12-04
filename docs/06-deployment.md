# 06 — Deployment (Netlify)

- Static site, no build step: Netlify publishes the repo root (`publish = "."`).
- Continuous deployment from GitHub `main`.
- OpenCV.js is **self-hosted** in `js/vendor/opencv.js` (10 MB). Reasons: the
  official URL (docs.opencv.org) was unreachable from our sandbox, CDNs can
  change or rate-limit, and same-origin `importScripts` avoids CORS concerns.
  It is served with a long immutable cache header.
- Netlify serves `.js` with `application/javascript` and compresses it
  automatically (brotli/gzip), so the 10 MB file transfers at ~2–3 MB.

## Sources
- Netlify — File-based configuration (`netlify.toml`): https://docs.netlify.com/configure-builds/file-based-configuration/
- Netlify — Custom headers: https://docs.netlify.com/routing/headers/
- Netlify — Deploy from Git: https://docs.netlify.com/site-deploys/create-deploys/
