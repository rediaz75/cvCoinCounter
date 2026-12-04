---
name: coin-classification
description: Best-effort US coin classification from detected circle radii using diameter ratios relative to the largest coin. Use when changing how coins are labelled or how the total is estimated.
---

# Coin classification (best effort)

US Mint diameters: penny 19.05 mm, nickel 21.21 mm, dime 17.91 mm,
quarter 24.26 mm, half-dollar 30.61 mm, dollar (Sacagawea/Presidential) 26.49 mm.

Without a known scale, we only know **relative** sizes.

## Step 0 — measure radii properly
`HoughCircles` radii are coarse and drop shadows pull them outward (we measured
+5…11 % on `samples/`). Refine each circle first (`refineCircle` in
`js/worker.js`): 72 rays from the Hough centre → first strong edge between
0.6r and 1.3r → Kasa least-squares circle fit → reject outliers twice.
After refinement radii were within ~2 % of ground truth.

## Step 1 — colour gate
Mean colour inside 0.6r: red − blue > 35 and saturation > 0.22 → copper →
only "penny" allowed; otherwise penny is not allowed.

## Step 2 — scale hypotheses
For every coin i and every allowed type t: scale `s = d(t) / (2 r_i)` mm/px.
Label every coin with the nearest allowed type; score = mean squared relative
diameter error + 0.004 per coin labelled dollar/half (rare in change).
Keep the best-scoring hypothesis. Using every coin as anchor (not only the
largest) stops one mis-measured coin from mislabelling the whole photo.

## Step 3 — total
Sum values; always display as **"Estimated total"**.

## Limitations to state in the UI
Dime vs penny differ by only 6 % (colour solves most of it); perspective,
blur, worn or tarnished coins and coloured backgrounds can still fool it.
