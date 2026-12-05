# Jacquard Dashboard – connection pack

Rugs Creation Jacquard loom dashboard (7 looms), moved off Google Apps Script so it can sit on any ERP.

## Files
| File | What it is |
|---|---|
| `jacquard-dashboard.html` | The full dashboard (8 tabs). One file, no build step. All data calls go through one function, `serverCall()`. |
| `docs/API-CONTRACT.md` | The 21 backend functions the page calls: inputs, outputs, rules. This is what your ERP side must provide. |
| `docs/DATA-MODEL.md` | The 12 tables (were Google Sheet tabs) with columns, plus the MasterData columns read from the ERP. |
| `docs/ERP-MAPPING.md` | Which ERP data feeds which part, and the business rules to port from `Code.gs`. |
| `reference/Code.gs`, `Setup.gs`, `Index.original.html` | Untouched originals, so nothing is lost. |

## Design (v2)
Restyled to match the Production Planning view: Rugs orange header, IBM Plex Mono labels, white KPI boxes, light and dark theme (Theme button), mobile layout, print summary. Capacity vs demand is a bullet bar (no gauges) and the forecast has a weekly bar chart. Loom cards show job progress. All text from the ERP is HTML-escaped. Tested at 1400 px and 375 px with normal and worst-case data (70-character names, emoji, Hindi text, injected HTML): no horizontal scroll, no script errors.

## How the page talks to the server
Every button/tab calls `serverCall('functionName', [args])`, which now does:

    POST  <backendUrl>
    {"fn":"getDashboardData","args":[]}
    -> {"ok":true,"result":{...}}      or      {"ok":false,"error":"message"}

Set the address before the page loads (or edit `JQ_CONFIG` near the top of the script):

    <script>window.JQ_CONFIG={backendUrl:'https://YOUR-GATEWAY/jacquard/rpc',authToken:'...'}</script>

With `backendUrl` empty the page opens but shows "Backend not connected".

## Connecting to another ERP through an MCP connector
The browser cannot talk to an MCP connector directly, so use a small gateway in the middle:

1. **Read side (open orders, item master, sqm per piece, buyer, merchant)** – the gateway calls the ERP's MCP tools (for Jet66: `pending_sales_orders`, `item_master`, `sales_register`, `get_tna`) and returns them as the `MasterData` rows described in `DATA-MODEL.md`.
2. **Write side (checkpoints, plans, production, jobs, sampling)** – these are shop-floor records. Keep them in a database you own (Supabase table set in `DATA-MODEL.md`). A read-only ERP connector cannot store them. If the other ERP has write tools, map the same tables there.
3. **Gateway** – one endpoint (Supabase Edge Function, Node, anything) implementing the 21 functions in `API-CONTRACT.md`. Port the logic from `reference/Code.gs`; `ERP-MAPPING.md` lists the rules.
4. Host `jacquard-dashboard.html` anywhere (your Workspace as a link module, or a static host) and set `backendUrl`.

## Things to know before going live
- Photos (3–5 floor photos per checkpoint) were saved to Google Drive; the gateway must store them (Supabase Storage) and return URLs.
- Loom capacity in `Loom_Master` was left at 0, so "Cap: 0 sqm" and OVER LOAD show until you fill it (see the screenshot).
- No login is built in; authentication belongs to the gateway (`authToken`).
- Sqm sampling formulas and the Sunday half-day (5/12) rule are in `ERP-MAPPING.md`.
