# Netlify deploy knowledge

- No build: `[build] publish = "."`, empty command.
- Headers: long cache for `/js/vendor/*` (versioned file, immutable).
- Netlify auto-compresses text assets; opencv.js (10 MB) → ~2–3 MB over the wire.
- Deploy previews are built for every PR; production = `main`.
- Check after deploy: `curl -sI https://<site>.netlify.app/js/vendor/opencv.js`
  → `200`, `content-type: application/javascript`.

## Sources
- https://docs.netlify.com/configure-builds/file-based-configuration/
- https://docs.netlify.com/routing/headers/
- https://docs.netlify.com/site-deploys/create-deploys/
- https://docs.netlify.com/site-deploys/deploy-previews/
