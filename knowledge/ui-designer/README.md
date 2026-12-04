# UI designer knowledge

## Proving "no freezing"
- A CSS `@keyframes` animation runs on the compositor and keeps moving even
  if JS is busy — but a JS-driven counter would stop. We show both: a CSS
  heartbeat dot and a `requestAnimationFrame` FPS readout that would drop to 0
  if the main thread blocked.
- Status text in an `aria-live="polite"` region.

## Accessibility checklist
- Every slider has a `<label for>` and an `<output>` showing its value.
- Buttons disabled (not just greyed) until the worker is ready.
- Visible `:focus-visible` outlines; text contrast ≥ 4.5:1.
- `prefers-reduced-motion`: slow the heartbeat rather than remove it.
- File input with `accept="image/*" capture="environment"` opens the rear
  camera on phones.

## Sources
- MDN — `<input type="file">` `capture`: https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/capture
- MDN — ARIA live regions: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/ARIA_Live_Regions
- MDN — `prefers-reduced-motion`: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
- web.dev — Animations and performance: https://web.dev/articles/animations-guide
- WCAG 2.2 contrast minimum: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
