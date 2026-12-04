---
name: coin-classification
description: Best-effort US coin classification from detected circle radii using diameter ratios relative to the largest coin. Use when changing how coins are labelled or how the total is estimated.
---

# Coin classification (best effort)

US Mint diameters: penny 19.05 mm, nickel 21.21 mm, dime 17.91 mm,
quarter 24.26 mm, half-dollar 30.61 mm, dollar (Sacagawea/Presidential) 26.49 mm.

Without a known scale, we only know **relative** sizes. Algorithm:
1. Take radii `r_i`. Let `R = max(r_i)`.
2. Hypothesise which coin type the largest coin is (quarter, nickel, penny,
   half, dollar). For each hypothesis `H`, the scale is `s = d(H) / (2R)` mm/px.
3. Assign each coin to the type whose diameter is nearest to `2 r_i s`; score =
   sum of squared relative errors.
4. Pick the hypothesis with the lowest score, with a small prior favouring
   "largest is a quarter" (most common in a pocket-change photo).
5. Total = sum of values. Always display as **"Estimated total"**.

Limitations to state in the UI: dime vs penny differ by only 6 %; perspective,
blur and shadows change measured radius by a few percent.
