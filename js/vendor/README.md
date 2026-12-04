# Vendored OpenCV.js

`opencv.js` is the official OpenCV **4.10.0** Emscripten/WebAssembly single-file
build (WASM embedded as base64), taken unmodified from the npm package
`@techstark/opencv-js@4.10.0-release.1` (`dist/opencv.js`).

- SHA-256: `19b46167b59efbef9cc3836264b0b657110833e4b1df84282004b8b3141c048d`
- License: Apache 2.0 (OpenCV), https://github.com/opencv/opencv/blob/4.x/LICENSE
- Loaded **only** by `js/worker.js` via `importScripts('vendor/opencv.js')`.

Self-hosted so the app does not depend on docs.opencv.org or a CDN being up.
