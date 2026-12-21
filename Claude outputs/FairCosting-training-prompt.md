# Fair Costing: training prompt (from 50 Sourcewiz Done sheets)

Paste everything below the line into your Claude terminal (Workspace folder).

---

Task: teach the Fair Costing module (`FAIRCOSTING_HTML_B64` in index.html, and edge function `faircosting-api`) how Rugs Creation really costs products. Follow CLAUDE.md. Never open index.html whole; use grep and the decode, patch, encode flow. Do NOT push until I say yes.

## Rules learned from the real sheets (same in all 5 folders)
1. Yarn/fabric line = kg per PIECE x (1 + wastage%) x rate per kg. For cushions, fabric lines are pieces x rate.
2. Process lines (weaving, binding, hemming, tumble, stitching and so on) = rate per PIECE. Tufting and weaving are quoted per piece, about Rs 150/sqm for tufting.
3. Forwarding & Packaging = rate x finished area in sqm, for rug, carpet, scatter carpet, bathmat and throw. Rate is 55 or 65 (scatter 50 to 65). Cushion is a fixed Rs per piece (about 86 incl. filler and carton).
4. Yarn + Process = yarn total + all process + forwarding.
5. Overhead = 35% of (Yarn + Process). Margin = 0 by default. Cost Total = (Yarn + Process) x 1.35.
6. Per sqm = Cost Total / finished area (width x length cm / 10000). Per sqm USD = per sqm / 95 (USD rate is 95 now; old sheets used 86). Cushion shows Per Pcs USD (cost / 95).
7. Typical wastage: cotton warp 3%, wool/polyester/chenille 5 to 10%, bathmat 10%, throw 10% (5% some), cushion fabric 0% and yarn 5 to 10%. Latex backing 0%.

## Ranges by product type (for sanity checks and AI hints)
| Type | Weaving/tufting Rs per sqm | Yarn kg per sqm | Final Rs per sqm |
|---|---|---|---|
| Carpet / pitloom or handloom rug | 65 to 520 (median about 190) | about 1 to 4 (median 2.8) | 750 to 2900 (median about 1000) |
| Hand-tufted carpet (wool + latex) | about 150 | about 4 (latex about 1 kg/sqm extra) | about 1000 to 1400 |
| Scatter carpet (small pitloom rug) | 50 to 450 (median about 150) | about 1.2 to 2 | 400 to 1180 (median about 840) |
| Bathmat (circular) | about 100 | about 1.8 | 350 to 670 |
| Throw (knit, jacquard, frameloom) | 15 to 100 (median about 70) | about 0.5 | 270 to 430 |
| Cushion | per piece: stitching 15 to 25, weaving 15 to 32 | per piece | Rs 270 to 490 per piece |

Extra process lines seen: core pipe (10), poly bag (4), hemming (5 to 10), tumble (20 to 60), tassel, handwork, zipper, spray latex, embroidery.

## Also train from the Costing Calculator
The Costing Calculator is the module `COSTING_HTML_B64` in index.html (data via `costing-api`). Grep it for `carpet_rug`, `bath_mat`, `cushions`, wastage defaults, packaging Rs/sqm (default 20), `AREA_TIER_PRODUCTS` and its area-tier pricing. Reuse those defaults and tier rules where they agree with the sheets above; where they disagree, list the difference in one line and ask me.

## What to do
1. Grep the module and `faircosting-api` for how overhead, forwarding, margin and the USD rate are done now. Compare with rules 3 to 6 and list the differences in ONE short message before changing anything.
2. Add a Product type selector: Carpet/Rug, Hand-tufted, Scatter carpet, Bathmat, Throw, Cushion. Each type sets defaults: forwarding rate (65 carpet, 55 others, cushion fixed per piece), wastage, overhead 35%, margin 0, USD rate 95 (editable), and shows a yellow "outside usual range" note when Rs per sqm is outside the table above.
3. Show Per sqm (INR and USD) for area products and Per piece (INR and USD) for cushion.
4. Give the AI reading prompt the product type and the typical process lines for that type, so it suggests the right lines (for example, tufted adds a latex row).
5. Keep gram, gsm, sqft unit maths unchanged (faircosting-api v32).
6. Run the node check and the gate. Update PROGRESS.md in ONE line. Commit, do not push.
7. Compare 3 real sheets (one carpet, one throw, one cushion) with the module result. Report differences in one line each.

---

