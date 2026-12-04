# 02 — `cv.HoughCircles` in OpenCV.js

```js
cv.HoughCircles(gray, circles, cv.HOUGH_GRADIENT, dp, minDist, param1, param2, minRadius, maxRadius);
```

| Param | Meaning | Our value |
|---|---|---|
| `image` | 8-bit single-channel (grayscale) input | blurred gray |
| `circles` | Output Mat, type `CV_32FC3`, 1×N; each = (x, y, r) | read via `circles.data32F` |
| `method` | `HOUGH_GRADIENT` (or `HOUGH_GRADIENT_ALT` in ≥4.3) | `HOUGH_GRADIENT` |
| `dp` | Inverse accumulator resolution. 1 = same as image, 2 = half | `1` |
| `minDist` | Min distance between centres. Too small → duplicates; too big → misses neighbours | `max(10, 1.5·minRadius)` |
| `param1` | Upper Canny threshold (lower = half) | `60` (100 missed silver coins on white; see tuning log) |
| `param2` | Accumulator threshold for centres. **Smaller → more (possibly false) circles** | slider, default 30 |
| `minRadius`, `maxRadius` | Radius search range in px | sliders |

## How it works (short)
1. Canny edges (`param1`).
2. For each edge pixel, vote along its gradient direction for possible centres (accumulator, scaled by `dp`).
3. Peaks above `param2` that are at least `minDist` apart become centres.
4. For each centre, pick the radius with the most edge support in `[minRadius, maxRadius]`.

## Tuning log (opencv-expert, on `samples/`, 1000 px long side)
| param1 | param2 | blur | sample-1 (6) | sample-2 (9) | sample-3 (4) |
|---|---|---|---|---|---|
| 100 | 30 | median+gauss | 5 | 9 | 3 |
| 100 | 20 | median+gauss | 6 | 9 | 4 |
| 80 | 30 | median+gauss | 6 | 9 | 3 |
| **60** | **30** | **median+gauss** | **6** | **9** | **4** |
| 60 | 20 | median+gauss | 6 | 9 | 5 (false +) |
| 40 | 20 | median+gauss | 6 | 9 | 8 (false +) |

Lower Canny thresholds keep the faint edge where a light silver coin meets
white paper; param2 then controls false positives. 60/30 is the default.

## Why blur first
Hough gradient is sensitive to noise and coin texture (letters, faces). The
official tutorial uses `medianBlur(img, 5)`. We add a GaussianBlur 9×9 for photos
with JPEG noise. Blur radius is fixed; the three sliders are enough to tune.

## Reading results in JS
```js
for (let i = 0; i < circles.cols; i++) {
  const x = circles.data32F[i * 3], y = circles.data32F[i * 3 + 1], r = circles.data32F[i * 3 + 2];
}
```

## Pitfalls found in research
- `maxRadius = 0` means "use max image dimension"; negative means "return centres only". We always pass a positive value.
- If `minDist` is smaller than the coin radius, Hough can report two centres inside one coin (e.g. the rim and an inner ring). With non-overlapping coins, `minDist = 1.5·minRadius` removes those duplicates.
- `circles` must be deleted like any Mat.

## Sources
- API reference: https://docs.opencv.org/4.x/dd/d1a/group__imgproc__feature.html#ga47849c3be0d0406ad3ca45db65a25d2d
- Tutorial (Python, same algorithm): https://docs.opencv.org/4.x/da/d53/tutorial_py_houghcircles.html
- OpenCV.js Hough Circle tutorial: https://docs.opencv.org/4.x/d3/de5/tutorial_js_houghcircles.html
- Yuen, Princen, Illingworth, Kittler (1990), *Comparative study of Hough transform methods for circle finding*, Image and Vision Computing 8(1) — the "21HT" gradient method OpenCV implements.
