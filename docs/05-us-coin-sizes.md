# 05 — US coin specifications

| Coin | Value | Diameter (mm) | Ratio to quarter |
|---|---|---|---|
| Dime | $0.10 | 17.91 | 0.738 |
| Penny | $0.01 | 19.05 | 0.785 |
| Nickel | $0.05 | 21.21 | 0.874 |
| Quarter | $0.25 | 24.26 | 1.000 |
| Dollar (Sacagawea / Presidential) | $1.00 | 26.49 | 1.092 |
| Half dollar | $0.50 | 30.61 | 1.262 |

Observations:
- Dime vs penny differ by only 6 % → the hardest pair; a 3 % radius error
  (blur, perspective) can flip them. Colour (copper hue) could help — noted as
  future work.
- Without a reference object we only know ratios, so we test a hypothesis for
  what the largest coin is and keep the best-fitting one (see
  `.claude/skills/coin-classification`).

## Sources
- United States Mint — Coin Specifications: https://www.usmint.gov/learn/coins-and-medals/coin-specifications
- Wikipedia — Coins of the United States dollar: https://en.wikipedia.org/wiki/Coins_of_the_United_States_dollar
