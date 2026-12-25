# Nutri-Score 2023 Algorithm Evaluation (Migration Plan)

Status: **Evaluation complete — awaiting primary PDF table cross-check before enabling `2023-v2.0.0`.**

LabelCheck currently computes **Nutri-Score 2017 (`METHOD_VERSION = '2017-v1.0.0'`)** in `packages/scoring/src/nutriscore.ts`, verified against Santé publique France 2017 tables and our 25 Indian product fixtures (`data/fixtures/indian-products.json`).

## Why We Did Not Silently Switch Yet

Per `AGENTS.md` (never guess regulatory thresholds), secondary web summaries omit or approximate several exact step boundaries in the 2023/2024 specification. Switching `METHOD_VERSION` without cross-checking every step against the official Santé publique France PDF would risk silent scoring drift.

## Verified Structural Changes (2017 → 2023/2024)

| Component                            | 2017 (`METHOD_VERSION = '2017-v1.0.0'`)          | 2023 / 2024 Update (Santé publique France)                               | Impact on Indian Packaged Foods                                          |
| ------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Sugars (solid foods)                 | 0–10 pts (`> 4.5 g` up to `> 45 g`)              | 0–15 pts (tightened scale starting `> 3.4 g` up to `> 51 g`)             | Stricter on glucose biscuits, cream biscuits, sweetened cereals          |
| Salt / Sodium (solid foods)          | 0–10 pts (`sodium > 90 mg` up to `> 900 mg`)     | 0–20 pts (`salt > 0.2 g` steps up to `> 4.0 g`)                          | Much stricter on masala chips, namkeen, instant noodles, pickles         |
| Protein (general foods)              | 0–5 pts (`> 1.6 g` up to `> 8.0 g`)              | 0–7 pts (red/processed meat capped at `2` pts)                           | Better differentiates dals, paneer, oats, peanut butter                  |
| Beverages scope                      | Water = A; dairy & plant drinks scored as solids | Milks, fermented milk drinks & plant-based drinks moved to **beverages** | Lowers sweet flavoured milks / lassi / oat drinks                        |
| Non-nutritive sweeteners (beverages) | No penalty                                       | **+4 penalty pts** when NNS present                                      | Drops zero-sugar / diet colas ~1 full grade                              |
| Solid food grade cut-offs            | A `≤ -1`, B `0–2`, C `3–10`, D `11–18`, E `≥ 19` | A `≤ 0`, B `1–2`, C `3–10`, D `11–18`, E `≥ 19`                          | Slightly more lenient Grade A boundary (`0`) offset by stricter N points |

## Exact Verification Checklist Before Implementing `nutriscore2023.ts`

1. `TODO: verify against official Santé publique France "Update of the Nutri-Score algorithm" 2023 PDF`:
   - Exact Energy (`kJ`), SFA (`g`), Sugars (`g` steps 0–15, esp. step 11), Salt (`g` steps 0–20) tables for general foods.
   - Exact Fiber (`g` steps 0–5) and Protein (`g` steps 0–7) tables and updated `N ≥ 11` protein-exclusion rule.
   - Exact Beverage 2024 energy, sugars, protein, FVL, and A–E cut-off tables.
2. Add `packages/scoring/src/nutriscore-2023.ts` alongside `nutriscore.ts` (never deleting 2017).
3. Add comparison fixtures in `data/fixtures/indian-products.json` verifying `2017` vs `2023` side by side.
4. Keep `methodVersion` explicit in `ScoreResult` and expose version transparency in `/how-we-score`.
