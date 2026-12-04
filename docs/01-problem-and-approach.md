# 01 — Problem and approach

**Goal:** count coins in a photo and estimate their value, entirely in the
browser (no server), fast enough to tune parameters live.

## Options considered
| Approach | Pros | Cons | Verdict |
|---|---|---|---|
| Threshold + `findContours` + `minEnclosingCircle` | Simple, fast | Touching coins merge; shadows/reflections break the threshold | Backup only |
| **`HoughCircles` (HOUGH_GRADIENT)** | Made for circles, robust to partial edges and uneven lighting, few params | Needs radius range; false positives on textured backgrounds | **Chosen** |
| Watershed segmentation | Splits touching coins | More steps, more params, harder to explain | Not needed — brief says coins don't overlap |
| ML model (TF.js / ONNX) | Could classify by face | Needs training data, large download, not "OpenCV.js" | Out of scope |

## Pipeline
1. Page draws the photo on a canvas (scaled so long side ≤ 1000 px) and grabs `ImageData`.
2. `ImageData` is **transferred** to the worker.
3. Worker: `matFromImageData` → `cvtColor(RGBA2GRAY)` → `medianBlur(5)` →
   `GaussianBlur(9×9, σ=2)` → `HoughCircles` → classify radii → draw numbered circles.
4. Worker returns annotated `ImageData` + `{coins, count, total, matsAlive}`.
5. Page shows the result and saves the run to IndexedDB.

## Constraints from the brief
- Light, plain background; coins not overlapping → Hough with `minDist ≈ 1.5·minRadius` works well.
- Graders may not have coins → bundled `samples/`.

## Sources
- OpenCV docs, *Hough Circle Transform*: https://docs.opencv.org/4.x/da/d53/tutorial_py_houghcircles.html
- OpenCV.js tutorial index: https://docs.opencv.org/4.x/d5/d10/tutorial_js_root.html
- OpenCV docs, *Contours in OpenCV.js*: https://docs.opencv.org/4.x/d5/daa/tutorial_js_contours_begin.html
- OpenCV docs, *Image Segmentation with Watershed*: https://docs.opencv.org/4.x/d3/db4/tutorial_py_watershed.html
