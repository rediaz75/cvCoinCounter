// Minimal OpenCV.js HoughCircles example (runs inside a worker after cv is ready).
// Every Mat is deleted in finally — see .claude/skills/mat-cleanup.
function findCircles(cv, imageData, { minRadius = 20, maxRadius = 80, param2 = 30 } = {}) {
  let src = null, gray = null, circles = null;
  try {
    src = cv.matFromImageData(imageData);         // CV_8UC4
    gray = new cv.Mat();
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.medianBlur(gray, gray, 5);
    circles = new cv.Mat();
    cv.HoughCircles(gray, circles, cv.HOUGH_GRADIENT, 1, minRadius * 1.5, 100, param2, minRadius, maxRadius);
    const out = [];
    for (let i = 0; i < circles.cols; i++) {
      out.push({ x: circles.data32F[i * 3], y: circles.data32F[i * 3 + 1], r: circles.data32F[i * 3 + 2] });
    }
    return out;
  } finally {
    if (src) src.delete();       // delete #1
    if (gray) gray.delete();     // delete #2
    if (circles) circles.delete(); // delete #3
  }
}
