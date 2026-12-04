# OpenCV expert knowledge

## Parameter tuning table (from experiments on `samples/`)
Images are downscaled so the long side is ≤ 1000 px before detection.

| Symptom | Fix |
|---|---|
| Extra circles on background texture / inside coins | raise `param2` (sensitivity ↓) or raise `minRadius` |
| Coins missed | lower `param2`; check radius range covers the coin |
| Two circles on one coin | raise `minDist` (we use 1.5·minRadius) |
| Radius jitters between runs | stronger blur; HOUGH_GRADIENT picks radius by edge support |

## Classification
Ratio-based; see `.claude/skills/coin-classification` and `classify.example.js`.

## Mat types cheat sheet
| Constant | Meaning |
|---|---|
| `cv.CV_8UC4` | RGBA bytes — what `matFromImageData` returns |
| `cv.CV_8UC1` | grayscale |
| `cv.CV_32FC3` | HoughCircles output (x, y, r floats) |

## Drawing
`cv.circle(mat, center, r, color, thickness)`, `cv.putText(mat, text, org,
cv.FONT_HERSHEY_SIMPLEX, scale, color, thickness)`. Colours on an RGBA Mat
are `[R, G, B, A]` (no BGR swap because the Mat came from ImageData).

## Sources
- https://docs.opencv.org/4.x/d3/de5/tutorial_js_houghcircles.html
- https://docs.opencv.org/4.x/dd/d1a/group__imgproc__feature.html (HoughCircles)
- https://docs.opencv.org/4.x/d6/d6e/group__imgproc__draw.html (circle, putText)
- https://docs.opencv.org/4.x/dd/d4d/tutorial_js_image_arithmetics.html
- https://www.usmint.gov/learn/coins-and-medals/coin-specifications
