// Ratio-based US coin classification (no known scale).
const COINS = [
  { label: 'dime', value: 0.10, d: 17.91 },
  { label: 'penny', value: 0.01, d: 19.05 },
  { label: 'nickel', value: 0.05, d: 21.21 },
  { label: 'quarter', value: 0.25, d: 24.26 },
  { label: 'dollar', value: 1.00, d: 26.49 },
  { label: 'half', value: 0.50, d: 30.61 },
];
function classify(radii) {
  const R = Math.max(...radii);
  let best = null;
  for (const anchor of COINS) {
    const s = anchor.d / (2 * R);                 // mm per px under this hypothesis
    let score = anchor.label === 'quarter' ? 0 : 0.002; // small prior for quarter
    const labels = radii.map(r => {
      const mm = 2 * r * s;
      let pick = COINS[0], err = Infinity;
      for (const c of COINS) { const e = Math.abs(mm - c.d) / c.d; if (e < err) { err = e; pick = c; } }
      score += err * err;
      return pick;
    });
    if (!best || score < best.score) best = { score, labels };
  }
  return best.labels;
}
// classify([50, 39.3, 43.7, 36.9]) → quarter, penny, nickel, dime
module.exports = { classify };
