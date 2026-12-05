# ERP mapping and rules to port

## What comes from the ERP
| Dashboard part | ERP data | Jet66 connector tool to start from (check the field names it returns) |
|---|---|---|
| Open work orders, scorecard, category chips | open sales orders for the Jacquard concern, qty, planned/actual finish | `pending_sales_orders`, `get_tna` / `tna_tracker` |
| Colour, size, category, sqm per piece | item master | `item_master`, `item_categories` |
| Buyer, merchant | party / order header | `parties`, `document_headers` |
| Done pcs/sqm | the dashboard's own `jq_production_lines` (not the ERP) | – |

Everything the floor people type (checkpoints, plans, production, jobs, sampling) lives in the `jq_` tables.

## Business rules (from Code.gs – port exactly)
1. **Done pcs** for an IO+SKU = sum of `actual_qty` in production lines. Pending pcs = qty − done (never below 0). Done sqm = pcs × sqm per piece.
2. **One active job per loom.** Planning a different IO on a busy loom is refused until Hold or Transfer.
3. **Plan gate:** a plan line needs the matching shift-start checkpoint first.
4. **Job auto-completes** when pending reaches 0 after a production entry.
5. **Start reading** = last End Reading of that loom (any job/date); "Restart from 0" is a client override.
6. **Capacity per shift** = loom 12-hr capacity; holiday = 0; Sunday Day shift = 5/12 of capacity; a loom listed down at shift start loses that shift.
7. **Week load** (Mon–Sun): demand = open rows whose planned finish falls in the week (Outsource overrides excluded; Reschedule overrides move the week). Status OVER if demand sqm > net capacity.
8. **Efficiency** per loom per shift = produced sqm ÷ expected sqm; OK at 90% or more; DOWN shifts excluded.
9. **Sampling sqm:** size "L X W" (cm) → L/100 × W/100 × qty; "L X W X H" → (L·W + 2·H·(L+W))/10000 × qty. PD numbers auto-run PD-0001, PD-0002…
10. **Costing:** manpower amount = headcount × rate per designation (from DayStart/NightStart checkpoints); cost per sqm = total amount ÷ total produced sqm.
11. **Weeks and dates** use Asia/Kolkata, Monday as week start.

## Known gaps in the original (worth fixing while porting)
- `getJobsOverview` recalculates pending for every job separately (slow with many jobs) – compute once with a grouped query.
- Capacity is 0 for all looms, so every week shows OVER LOAD.
- HTML is built by string-joining with unescaped IO/SKU/buyer text; escape it in the page if ERP data can contain `<` or quotes.
