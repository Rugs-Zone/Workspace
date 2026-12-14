// buyer-orders-api — the Buyer Order Dashboard, moved out of Google Apps Script.
//
// Same numbers as the Apps Script "Buyer Order Portal" (getOrdersForBuyer), but
// read from the Google-Sheet copies that SupabaseSync.gs already pushes every
// 10 minutes (ppc_sheets / ppc_sheet_chunks):
//   Vinay Sir MIS_MasterData  (live mirror of MasterData_Live — fresher than the
//                              PPC_MASTER_MasterData_Live_Snapshot copy, which lags)
//   OUTSOURCE_PO_RM_PO_RM / _vPoInternal2 / _POSheet
// 14 Dec 2026: OR, when Admin switches "Order data source" to ERP, from bo_erp_orders (pulled from the
// ERP order API by erp.ts - see that file). Same output shape, so the dashboard, buyer portal and buyer
// logins need no change. The source of this file is kept in server/buyer-orders-api/ (deployed v29+).
//
// Actions (POST {action, ...}):
//   boBuyers      {requester_doc_id, session_token}                 -> buyer list (from Buyer Email Directory)
//   boOrders      {requester_doc_id, session_token, buyer}          -> that buyer's open orders (full, with IO/SKU)
//   boEmail       {requester_doc_id, session_token, buyer, to?, cc?} -> saves a snapshot + emails the buyer link
//                                                       (to omitted = the email saved in the directory)
//   boSnapshot    {token}                            -> public: one emailed buyer link (no IO/SKU)
//   boWeeklyTick  {cron_key}                         -> auto-email runner (pg_cron every 5 min; sends only when due)
//   boWeeklyGet / boWeeklySave / boWeeklyRunNow / boWeeklyTest  -> control panel (Rugs-Zone Buyer Order
//                 Dashboard: Workspace admins + people with the "buyerorder" module; Buyer Admin: super admins.
//                 Everyone else who can open those screens sees the settings read-only.)
//                 orders link if open orders, samples link if samples, portal sign-in / create-login button;
//                 unregistered contacts get a create-login invite even when they have nothing open.
//                 Optional one-time notice (settings.notice = {week: "YYYY-MM-DD", text}) is added on top of
//                 that day's email and sent to every contact, even those with nothing open.
//   boErpGet / boErpSave / boErpTest / boErpSyncNow / boErpCompare / boErpTick -> erp.ts
// Staff actions require a valid server-side session: the caller's session_token (issued by deleg-api login)
// must be live and belong to requester_doc_id. A bare doc id is no longer accepted as proof of sign-in.
// GET ?asset=logo.png -> the RC logo used in emails.
// GET ?api=orders&buyer=X&key=K -> drop-in replacement for the Apps Script ?api=orders
//   endpoint that buyer-hub / deleg-admin call (key = deleg_meta.buyer_portal_bridge_key).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.10";
import { erpRoute, erpOrders, erpSource } from "./erp.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const WORKSPACE_URL = "https://rugs-zone.github.io/Workspace/";
const FN_URL = (Deno.env.get("SUPABASE_URL") || "") + "/functions/v1/buyer-orders-api";
const LOGO_URL = FN_URL + "?asset=logo.png";
const LOGO_PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAADYAAABQCAMAAABlNnaoAAAAYFBMVEXhRwDnTQB7DwCkKwDLOADJPQDGPQDxTgD5UgCyNQA8BAD/qgD+UQAAAAD7TgD//wDcRQDkRwD+PAD0SwCFKQD/fwD+VABPEwDZRAD/AAC8PQDvTACqVQDrSgD3SwD9UgAyZKr3AAAAIHRSTlNfIQ0dGIRi06BPCgP+APoBmM0ESBwCAw2yAQeKA7MrYNV9rgkAAAL5SURBVHjanZgLk6MgDIABba09Y8UKLT7a//8vL8B1TiXG2szujqN+m0CeKABuhwVAwE8iQDZHRSjE7tVR0V3A6gPCY5SSiEyXy9BtG1lTjHirz5ZYIe8rEY1eguGyeXWesK3ddIA86xmHF4XI8Xabj0qNo8dcuxZrHcBj+HC40nrIAIwdjbl9jEzkZkdwPT6qA4e/k0TbnELjIMtVWT4Quz5W4o0BUH9g8Aj+4L+Wzt/L0PairgrvbvlcSYPLMMjZbAqcQP2A1mX3aeHudPOFcg4slP6dF7T+GoSOC6033V1Vg3/RyKbSGaBuA/kU9ias9YOlrkbLLK5G1J7CDT9/IA7DOxPccIGvO7IW5LBwIoPVQQmAQ7if5iHDYHjL60EPI5dPizd4THgM3WDktH7EGSmjkS00q+csNniPY0j5PfxWWwio3pt4y4s087bdLaKJJjFxhhHBBSFBehDVFpY/V/XshKEc08pkE7WCgFFi//0VZJGJWFKrrUEn+3ztn+QuB8zJpCq0Ju5HVjHaKOkU6bMZJt/ivRLRPBWGldV03OnN8nrBkgOPgsXI7O6xJtQHsbqEsYULRbFGZuAsjyUFz0uPUQwThyXlNZZYB1fNYRsyQlZzWNo6UPaxH7VRbVG2uxjpgBZTdA9L3V38hlW+JvMOuFNDQg9ux91SL6XQXwWXylQ3F5UJoc+7oUxJ3vvkZhPH9UuxxtrYotg0TcTgfOErF18UpHzNRcr/ZZIrQWsH6EbGMskXPCK4xDVYyZbXNeaDpAn62GJ+J3pKdQ7r41oH2RaL0Ey5RkWPM2VUx7VFatkXkLtNmGz57eGW/8HcDwNGG9Z2cJzxc8nYob4jw1PAnD356WT8flQLRlpc1uvgYIiYwV3UB8fQgJ2qQ0PvDPMjdszAdMRmMIyzs59GiYGe1bZ1fNjBtg4re9jG0WgXow9iX2DUse8bjDhkfocRR1rqJBwx9gBNz2pmrW15XCc/DjwFJg6UzMeBHz9F0B8+Qhdwmx8+/gLVUugPSD22SgAAAABJRU5ErkJggg==";
const TZ = "Asia/Kolkata";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const ok = (data: unknown) => json({ ok: true, data });
const fail = (error: string, status = 400) => json({ ok: false, error }, status);
// 401 + code SESSION_EXPIRED makes the Workspace sign this browser out and ask for a fresh login.
const sessionFail = () => json({ ok: false, error: "Please sign in again.", code: "SESSION_EXPIRED" }, 401);

// ---------------------------------------------------------------- sheet copies
const KEYS: Record<string, string> = {
  master: "Vinay Sir MIS_MasterData",   // swapped for the live 1-minute copy when SupabaseSync v2.2 runs (see loadTables)
  porm: "OUTSOURCE_PO_RM_PO_RM",
  vpo: "OUTSOURCE_PO_RM_vPoInternal2",
  posheet: "OUTSOURCE_PO_RM_POSheet",
};
type Table = { rows: any[][]; col: (n: string) => number; hasCol: (n: string) => boolean; updatedAt: string };
const norm = (h: string) => String(h ?? "").replace(/\s+/g, " ").trim();
let CACHE: { at: number; sig: string; tables: Record<string, Table>; idx: any } | null = null;

async function loadTables(): Promise<{ tables: Record<string, Table>; idx: any }> {
  const LIVE = "PPC_MASTER_MasterData_Live_Snapshot";
  const { data: lv } = await sb.from("ppc_sheets").select("label,updated_at").eq("key", LIVE).maybeSingle();
  // SupabaseSync v2.2 copies the LIVE MasterData_Live tab here every minute (label "MasterData_Live").
  KEYS.master = lv && lv.label === "MasterData_Live" && Date.now() - new Date(lv.updated_at).getTime() < 10 * 60 * 1000 ? LIVE : "Vinay Sir MIS_MasterData";
  const keys = Object.values(KEYS);
  const { data: metas, error } = await sb.from("ppc_sheets").select("key,cols,hash,updated_at").in("key", keys);
  if (error) throw error;
  const sig = (metas || []).map((m: any) => m.key + ":" + (m.hash || m.updated_at)).sort().join("|");
  if (CACHE && CACHE.sig === sig && Date.now() - CACHE.at < 10 * 60 * 1000) return CACHE;
  const tables: Record<string, Table> = {};
  for (const m of metas || []) {
    const rows: any[][] = [];
    let from = 0;
    for (;;) {
      const { data: ch, error: e2 } = await sb.from("ppc_sheet_chunks").select("chunk,rows").eq("key", m.key).order("chunk").range(from, from + 9);
      if (e2) throw e2;
      for (const c of ch || []) for (const r of c.rows || []) rows.push(r);
      if (!ch || ch.length < 10) break;
      from += 10;
    }
    const idx: Record<string, number> = {};
    (m.cols || []).forEach((h: string, i: number) => { const k = norm(h); if (k && !(k in idx)) idx[k] = i; });
    tables[m.key] = {
      rows, updatedAt: m.updated_at,
      col: (n: string) => { const k = norm(n); if (!(k in idx)) throw new Error('Column not found in ' + m.key + ': "' + n + '"'); return idx[k]; },
      hasCol: (n: string) => norm(n) in idx,
    };
  }
  for (const k of keys) if (!tables[k]) throw new Error("Sheet copy " + k + " is missing — check SupabaseSync.gs.");
  CACHE = { at: Date.now(), sig, tables, idx: buildIndexes(tables) };
  return CACHE;
}

// ---- same three indexes as the Apps Script (buildProductionIndex_ / buildPOSheetIndex_ / buildLatexIndex_)
function buildIndexes(t: Record<string, Table>) {
  // Production: if ANY row for key+merchant has an ItemStage containing "TUFFTING",
  // only the TUFFTING rows are summed; otherwise every row is summed.
  const grouped: Record<string, { tq: number; has: boolean; oq: number }> = {};
  const addFrom = (tb: Table, keyCol: string, merchCol: string, rcvdCol: string, stageCol: string) => {
    const kc = tb.col(keyCol), mc = tb.col(merchCol), rc = tb.col(rcvdCol), sc = tb.hasCol(stageCol) ? tb.col(stageCol) : null;
    for (const r of tb.rows) {
      const key = String(r[kc] ?? "").trim();
      if (!key) continue;
      const merchant = String(r[mc] ?? "").trim().toUpperCase();
      const qty = Number(r[rc]) || 0;
      const stage = sc !== null ? String(r[sc] ?? "").trim().toUpperCase() : "";
      const ik = key + "||" + merchant;
      const g = grouped[ik] || (grouped[ik] = { tq: 0, has: false, oq: 0 });
      if (stage.indexOf("TUFFTING") !== -1) { g.tq += qty; g.has = true; } else g.oq += qty;
    }
  };
  addFrom(t[KEYS.porm], "Unique ID", "Overall Accountability", "Rcvd", "ItemStage");
  addFrom(t[KEYS.vpo], "Unique Key", "Overall Accountable", "Rcvd", "ItemStage");
  const production: Record<string, number> = {};
  for (const k of Object.keys(grouped)) production[k] = grouped[k].has ? grouped[k].tq : grouped[k].oq;

  // POSheet: finished goods only (Item mentions CARPET/CUSHION/THROW/POUF/RUNNER/RUG)
  const ps = t[KEYS.posheet];
  const posheet: Record<string, number> = {};
  { const ic = ps.col("Item"), kc = ps.col("Unique Key"), rc = ps.col("Rcvd");
    for (const r of ps.rows) {
      if (!/CARPET|CUSHION|THROW|POUF|RUNNER|RUG/i.test(String(r[ic] ?? ""))) continue;
      const key = String(r[kc] ?? "").trim();
      if (!key) continue;
      posheet[key] = (posheet[key] || 0) + (Number(r[rc]) || 0);
    } }

  // Latex: PO_RM rows whose Overall Accountability is LATEX
  const pr = t[KEYS.porm];
  const latex: Record<string, number> = {};
  { const kc = pr.col("Unique ID"), ac = pr.col("Overall Accountability"), rc = pr.col("Rcvd");
    for (const r of pr.rows) {
      if (String(r[ac] ?? "").trim().toUpperCase() !== "LATEX") continue;
      const key = String(r[kc] ?? "").trim();
      if (!key) continue;
      latex[key] = (latex[key] || 0) + (Number(r[rc]) || 0);
    } }
  return { production, posheet, latex };
}

// ---------------------------------------------------------------- formatting
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dateParts(v: any): [number, number, number] | null {
  if (v === "" || v === null || v === undefined || v === false) return null;
  const s = String(v).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);          // how SupabaseSync stores real sheet dates
  if (m) return [+m[1], +m[2], +m[3]];
  const d = new Date(typeof v === "number" ? v : s);
  if (isNaN(d.getTime())) return null;
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d).split("-");
  return [+p[0], +p[1], +p[2]];
}
const pad = (n: number) => String(n).padStart(2, "0");
function fmtDate(v: any): string {
  if (!v) return "";
  const p = dateParts(v);
  return p ? pad(p[2]) + "-" + MON[p[1] - 1] + "-" + p[0] : String(v);
}
function isoDate(v: any): string {
  if (!v) return "";
  const p = dateParts(v);
  return p ? p[0] + "-" + pad(p[1]) + "-" + pad(p[2]) : "";
}
const fmtMoney = (n: number) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US");
function esc(s: unknown) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)); }

function stageStatus(applies: boolean, startActual: any, finishActual: any) {
  if (!applies) return { applies: false, status: "N/A" };
  if (finishActual) return { applies: true, status: "Completed" };
  if (startActual) return { applies: true, status: "Running" };
  return { applies: true, status: "Not Started" };
}
function stageQty(status: string, v: any): any {
  if (status === "N/A") return "N/A";
  if (status === "Not Started") return 0;
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

// ---------------------------------------------------------------- orders
// Sheets or ERP, as Admin switched it (bo_erp_config.source). Default and fallback: Sheets.
async function ordersForBuyer(buyer: string): Promise<any> {
  if ((await erpSource(sb)) === "erp") return await erpOrders(sb, buyer);
  return await sheetOrdersForBuyer(buyer);
}
// ---------------------------------------------------------------- orders from the Sheet copies (port of getOrdersForBuyer)
async function sheetOrdersForBuyer(buyer: string) {
  const { tables, idx } = await loadTables();
  const t = tables[KEYS.master];
  const c = (n: string) => t.col(n);
  const DL = 115; // column DL (0-based)
  const exIndiaCol = t.hasCol("Ship Date (2)") ? c("Ship Date (2)") : (t.hasCol("Ex India Date") ? c("Ex India Date") : (t.rows.length && t.rows[0].length > DL ? DL : -1));
  const buyerCol = c("Buyer"), ioCol = c("IO No"), skuCol = c("SKU No"), merchantCol = c("Concern Production Merchant"), shipActualCol = c("Ship date Actual");
  const out: any[] = [];
  for (const r of t.rows) {
    if (String(r[buyerCol] ?? "").trim() !== buyer) continue;
    if (!r[ioCol]) continue;
    if (r[shipActualCol]) continue;

    const stitchApplies = String(r[c("Stitching")] ?? "").trim().toUpperCase() === "YES";
    const latexApplies = String(r[c("Latexing")] ?? "").trim().toUpperCase() === "YES";
    const yarn = stageStatus(true, r[c("Natural Yarn Start Actual")] || r[c("Natural Fabric Start Actual")], r[c("Natural Yarn Finish Actual")] || r[c("Natural Fabric Finish Actual")]);
    const dyeing = stageStatus(true, r[c("Yarn  Dyeing Start Actual")] || r[c("Fabric Dyeing Start Actual")], r[c("Yarn Dyeing Finish Actual")] || r[c("Fabric Dyeing Finish Actual")]);
    const weaving = stageStatus(true, r[c("Weaving/Tufting/Knitting Start Actual")], r[c("Weaving/Tufting/Knitting Finish Actual")]);
    const stitching = stageStatus(stitchApplies, r[c("Stitching Start Actual")], r[c("Stitching  Finish Actual")]);
    const latexing = stageStatus(latexApplies, r[c("Latexing Start Actual")], r[c("Latexing Finish Actual")]);
    const packing = stageStatus(true, r[c("Packing/Finishing Start Actual")], r[c("Packing/Finishing Complete Actual")]);

    const io = r[ioCol], sku = r[skuCol];
    const merchant = String(r[merchantCol] ?? "").trim().toUpperCase();
    const production = idx.production[(io + " | " + sku) + "||" + merchant] || 0;
    const ukey = (io + " | " + sku).trim();
    const posheetQty = idx.posheet[ukey] || 0;
    const latexFromMaster = stageQty(latexing.status, r[c("Latexing Completed")]);
    const latexFromPoRm = idx.latex[ukey] || 0;
    const latexQty = latexFromMaster === "N/A" ? "N/A" : latexFromMaster + latexFromPoRm;
    const packingQty = stageQty(packing.status, r[c("Packing Completed")]);

    const applicable = [yarn, dyeing, weaving, stitching, latexing, packing].filter((s) => s.applies);
    const done = applicable.filter((s) => s.status === "Completed").length;
    const progressPct = applicable.length ? Math.round((done / applicable.length) * 100) : 0;

    let packagingStatus = "Pending";
    if (r[c("Packaging In-House Date")]) packagingStatus = "In-House";
    else if (r[c("Packaging Ordered Date")]) packagingStatus = "Ordered";
    // Ship date = EX-INDIA date from MasterData column DL (header "Ship Date", stored by
    // SupabaseSync as "Ship Date (2)" because col O is also "Ship Date"). Only this dashboard
    // uses it; falls back to the ex-factory date only if DL is blank.
    const shipDateRaw = (exIndiaCol >= 0 ? r[exIndiaCol] : "") || r[c("Effective Ship Date")] || r[c("Ship Date")];
    out.push({
      buyer_po: String(r[c("Buyer Po Number")] ?? ""),
      io: String(io),
      sku: String(sku ?? ""),
      buyer_article_no: String(r[c("Buyer Article No")] ?? ""),
      category: r[c("Category")] || "",
      qty: Number(r[c("QTY")]) || 0,
      value: Number(r[c("Value")]) || 0,
      shipped_qty: r[c("SoldQty")] === "" ? 0 : Number(r[c("SoldQty")]) || 0,
      balance_qty: r[c("BalQty")] === "" ? 0 : Number(r[c("BalQty")]) || 0,
      purchase_yarn: yarn.status,
      dyeing_status: dyeing.status,
      weaving_status: weaving.status,
      produced_qty: production + posheetQty,
      stitch_applies: stitchApplies,
      stitching_status: stitching.status,
      latex_applies: latexApplies,
      latexing_status: latexing.status,
      latex_qty: latexQty,
      packing_status: packing.status,
      packing_qty: packingQty,
      packaging_status: packagingStatus,
      inspection_date: fmtDate(r[c("Inspection Planned")]),
      container_booking_status: r[c("Container Booking Request")] ? "Requested" : "Not Started",
      ship_date: fmtDate(shipDateRaw),
      ship_date_iso: isoDate(shipDateRaw),
      progress_pct: progressPct,
      order_status: progressPct >= 100 ? "Completed" : "Pending",
    });
  }
  return { orders: out, as_of: t.updatedAt };
}
const stripForBuyer = (orders: any[]) => orders.map((o) => { const c = { ...o }; delete c.io; delete c.sku; return c; });

// ---------------------------------------------------------------- auth + helpers
async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
// doc_id that owns a live server-side session (same table/hash deleg-api login uses), or null.
async function sessionDocId(token: unknown): Promise<string | null> {
  const t = typeof token === "string" ? token.trim() : "";
  if (t.length < 10) return null;
  const { data } = await sb.from("deleg_sessions").select("doc_id,expires_at,revoked_at").eq("token_hash", await sha256Hex(t)).maybeSingle();
  if (!data || data.revoked_at) return null;
  if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) return null;
  return data.doc_id;
}
async function requester(id: unknown, token: unknown) {
  const docId = String(id || "").trim();
  if (!docId) return null;
  const sdoc = await sessionDocId(token);
  if (!sdoc || sdoc !== docId) return null;   // a doc id alone is not proof of sign-in
  const { data, error } = await sb.from("deleg_doers").select("doc_id,name,delegation_name,is_admin,is_deleted").eq("doc_id", docId).maybeSingle();
  if (error) throw error;
  return data && !data.is_deleted ? data : null;
}
async function bridgeKey(): Promise<string> {
  const { data } = await sb.from("deleg_meta").select("value").eq("key", "buyer_portal_bridge_key").maybeSingle();
  return typeof data?.value === "string" ? data.value : "";
}
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function parseEmails(raw: unknown): string[] {
  const seen: Record<string, boolean> = {};
  return String(raw || "").split(/[,;\s]+/).map((e) => e.trim()).filter((e) => {
    if (!e || !emailRe.test(e)) return false;
    const k = e.toLowerCase();
    if (seen[k]) return false;
    seen[k] = true;
    return true;
  });
}
async function samplingLink(code: string): Promise<string> {
  try {
    const { count } = await sb.from("deleg_sampling_ios_lite").select("io_id", { count: "exact", head: true }).eq("buyer", code);
    if (!count) return "";
    const { data: ex } = await sb.from("deleg_sampling_buyer_links").select("token").eq("buyer_code", code).limit(1);
    let token = ex && ex.length ? ex[0].token : null;
    if (!token) {
      token = crypto.randomUUID();
      const { error } = await sb.from("deleg_sampling_buyer_links").insert({ token, buyer_code: code, created_by: "buyer_orders" });
      if (error) return "";
    }
    return WORKSPACE_URL + "?sampling=" + token;
  } catch (_e) { return ""; }
}
// Email in the same look as the Workspace / Buyer Portal: dark header, orange accent, white card.
type Btn = { url: string; label: string; style: "pri" | "dark" | "ghost" };
function emailHtml(o: { buyer: string; intro: string; stats?: any; buttons: Btn[]; note?: string; notice?: string }) {
  const box = (label: string, val: string, color: string) =>
    '<td width="33%" style="padding:4px"><div style="text-align:center;padding:12px 6px;border:1px solid #E7E2D9;border-top:3px solid ' + color + ';border-radius:10px;background:#ffffff">' +
    '<div style="font-size:11px;color:#5B5E66;margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em;font-weight:700">' + label + '</div><div style="font-size:22px;font-weight:800;color:#1C1B19">' + val + "</div></div></td>";
  const btn = (b: Btn) => {
    const st = b.style === "pri" ? "background:#ff5a0a;color:#ffffff;border:2px solid #ff5a0a"
      : b.style === "dark" ? "background:#0b0b0c;color:#ffffff;border:2px solid #0b0b0c" : "background:#ffffff;color:#ff5a0a;border:2px solid #ff5a0a";
    return '<tr><td align="center" style="padding:6px 0"><a href="' + esc(b.url) + '" style="display:block;max-width:320px;' + st + ';text-decoration:none;font-weight:700;font-size:15px;padding:13px 20px;border-radius:10px;font-family:Arial,Helvetica,sans-serif">' + esc(b.label) + " &rarr;</a></td></tr>";
  };
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ec;padding:28px 0;font-family:Arial,Helvetica,sans-serif"><tr><td align="center">' +
    '<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e7e2d9">' +
    '<tr><td style="background:#0b0b0c;padding:24px 28px;border-bottom:4px solid #ff5a0a">' +
      '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:12px"><img src="' + esc(LOGO_URL) + '" width="27" height="40" alt="RC" style="display:block"></td>' +
      '<td><div style="font-size:17px;font-weight:800;color:#ffffff">Rugs Creation</div><div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#ff9a5c;font-weight:700;margin-top:3px">Buyer Portal</div></td></tr></table>' +
      '<div style="font-size:24px;font-weight:800;color:#ffffff;margin-top:18px">Hello ' + esc(o.buyer) + ",</div>" +
      '<div style="font-size:14px;color:#c7cad3;margin-top:6px;line-height:1.5">' + o.intro + "</div></td></tr>" +
    '<tr><td style="padding:22px 24px 8px">' +
      (o.notice ? '<div style="font-size:14px;color:#1C1B19;line-height:1.6;margin:0 0 16px;padding:14px 16px 6px;background:#FFF7F2;border-left:4px solid #ff5a0a;border-radius:8px">' + o.notice + "</div>" : "") +
      (o.stats ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:14px"><tr>' +
        box("Active orders", String(o.stats.activeOrders), "#ff5a0a") + box("Total items", String(o.stats.totalItems), "#0b0b0c") + box("In-hand value", o.stats.totalValue, "#1f9d55") + "</tr></table>" : "") +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + o.buttons.map(btn).join("") + "</table>" +
      (o.note ? '<p style="font-size:12.5px;color:#5B5E66;text-align:center;line-height:1.55;margin:14px 0 4px">' + o.note + "</p>" : "") +
    "</td></tr>" +
    '<tr><td style="padding:16px 24px 22px;text-align:center;color:#5B5E66;font-size:12px;line-height:1.6;background:#FAF8F5;border-top:1px solid #E7E2D9">' +
      "Thank you for your continued partnership.<br>Please reach out to your account manager with any questions.<br><b style=\"color:#1C1B19\">— The Rugs Creation Team</b></td></tr>" +
    "</table></td></tr></table>";
}
// Portal button for one contact: "Sign in" when they already have a login, otherwise a fresh
// one-time "Create your login" invite (same invite flow as Buyer Admin → Invite).
async function portalButton(code: string, email: string, registered: Set<string>, by: string): Promise<Btn> {
  if (registered.has(email.toLowerCase())) return { url: WORKSPACE_URL + "?buyer=login", label: "Sign in to your Buyer Portal", style: "ghost" };
  const token = crypto.randomUUID();
  const { error } = await sb.from("deleg_buyer_invites").insert({ token, buyer_code: code, codes: [code], email: email.toLowerCase(), created_by: by, kind: "invite" });
  if (error) return { url: WORKSPACE_URL + "?buyer", label: "Open your Buyer Portal", style: "ghost" };
  return { url: WORKSPACE_URL + "?invite=" + token, label: "Create your Buyer Portal login", style: "ghost" };
}
async function registeredEmails(code: string): Promise<Set<string>> {
  const { data } = await sb.from("deleg_buyer_accounts").select("email,buyer_codes,status");
  const set = new Set<string>();
  for (const a of data || []) if (a.status !== "blocked" && Array.isArray(a.buyer_codes) && a.buyer_codes.includes(code)) set.add(String(a.email || "").toLowerCase());
  return set;
}
async function samplesCount(code: string): Promise<number> {
  const { count } = await sb.from("deleg_sampling_ios_lite").select("io_id", { count: "exact", head: true }).eq("buyer", code);
  return count || 0;
}
async function saveSnapshot(code: string, orders: any[]) {
  const token = crypto.randomUUID();
  const { error } = await sb.from("deleg_buyer_snapshots").insert({ token, buyer_code: code, orders: stripForBuyer(orders), created_at: new Date().toISOString() });
  if (error) throw error;
  return WORKSPACE_URL + "?orders=" + token;
}
const statsOf = (orders: any[]) => ({
  activeOrders: new Set(orders.map((o: any) => o.io)).size,
  totalItems: orders.length,
  totalValue: fmtMoney(orders.reduce((a: number, o: any) => a + (o.value || 0), 0)),
});
// ---------------------------------------------------------------- auto-email settings
type Notice = { week: string; text: string };
type WeeklySettings = { enabled: boolean; day: number; hour: number; orders: boolean; samples: boolean; invites: boolean; excluded: string[]; run_now?: string | null; notice?: Notice | null };
const DEFAULT_WEEKLY: WeeklySettings = { enabled: true, day: 1, hour: 10, orders: true, samples: true, invites: true, excluded: [], run_now: null, notice: null };
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
async function getWeekly(): Promise<WeeklySettings> {
  const { data } = await sb.from("deleg_meta").select("value").eq("key", "buyer_weekly_settings").maybeSingle();
  const v = (data?.value && typeof data.value === "object") ? data.value : {};
  const s: WeeklySettings = { ...DEFAULT_WEEKLY, ...(v as any) };
  if (!data) { // first use: carry over the old on/off switch
    const { data: en } = await sb.from("deleg_meta").select("value").eq("key", "buyer_weekly_enabled").maybeSingle();
    if (en && en.value === false) s.enabled = false;
  }
  s.excluded = Array.isArray(s.excluded) ? s.excluded.map(String) : [];
  return s;
}
async function saveWeekly(s: WeeklySettings) {
  const { error } = await sb.from("deleg_meta").upsert({ key: "buyer_weekly_settings", value: s });
  if (error) throw error;
  await sb.from("deleg_meta").upsert({ key: "buyer_weekly_enabled", value: !!s.enabled });
}
// The one-time notice as email HTML, if it belongs to today's (IST) run. Test emails show it until its day has passed.
function noticeHtml(cfg: WeeklySettings, test: boolean): string {
  const n = cfg.notice;
  if (!n || !n.text || !n.week) return "";
  const today = istDate().ymd;
  if (test ? n.week < today : n.week !== today) return "";
  return String(n.text).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    .map((p) => '<p style="margin:0 0 10px">' + esc(p).replace(/\n/g, "<br>") + "</p>").join("");
}
// Who is asking, and may they change the auto-email settings?
//  - Rugs-Zone staff (requester_doc_id + live session_token): admins, or anyone given the "buyerorder" module to manage.
//  - Buyer Admin (ba_token): super admins; staff admins can look but not change.
async function controller(body: any): Promise<{ who: string; canEdit: boolean } | null> {
  if (body?.ba_token) {
    const t = String(body.ba_token);
    const { data: ses } = await sb.from("deleg_buyer_admin_sessions").select("admin_id,expires_at,last_seen_at").eq("token", t).maybeSingle();
    if (!ses || new Date(ses.expires_at).getTime() < Date.now() || Date.now() - new Date(ses.last_seen_at).getTime() > 30 * 60000) return null;
    const { data: u } = await sb.from("deleg_buyer_admin_users").select("username,role,active").eq("id", ses.admin_id).maybeSingle();
    if (!u || !u.active) return null;
    await sb.from("deleg_buyer_admin_sessions").update({ last_seen_at: new Date().toISOString() }).eq("token", t);
    return { who: "buyer-admin:" + u.username, canEdit: u.role === "super" };
  }
  const docId = String(body?.requester_doc_id || "").trim();
  if (!docId) return null;
  const sdoc = await sessionDocId(body?.session_token);
  if (!sdoc || sdoc !== docId) return null;   // a doc id alone is not proof of sign-in
  const { data: d } = await sb.from("deleg_doers").select("doc_id,is_admin,managed_modules,is_deleted").eq("doc_id", docId).maybeSingle();
  if (!d || d.is_deleted) return null;
  const mm = Array.isArray(d.managed_modules) ? d.managed_modules : [];
  return { who: d.doc_id, canEdit: !!d.is_admin || mm.includes("buyerorder") };
}
function nextRunText(s: WeeklySettings) {
  if (!s.enabled) return "Off";
  return "Every " + DAY_NAMES[s.day] + " from " + pad(s.hour) + ":00 IST";
}
// One buyer's weekly email (Monday). Returns what happened, for the activity log.
async function weeklyForBuyer(code: string, emailsRaw: string, cfg: WeeklySettings = DEFAULT_WEEKLY, testTo?: string) {
  const emails = testTo ? [testTo] : parseEmails(emailsRaw);
  if (!emails.length) return { status: "skipped", reason: "no_email" };
  const [r, nSamples, reg] = await Promise.all([ordersForBuyer(code), samplesCount(code), registeredEmails(code)]);
  const ordersUrl = cfg.orders && r.orders.length ? await saveSnapshot(code, r.orders) : "";
  const sampUrl = cfg.samples && nSamples ? await samplingLink(code) : "";
  const notice = noticeHtml(cfg, !!testTo);
  const sent: string[] = [], skipped: string[] = [];
  for (const em of emails) {
    const isReg = testTo ? true : reg.has(em.toLowerCase());
    if (!ordersUrl && !sampUrl && !notice && (isReg || !cfg.invites)) { skipped.push(em); continue; }   // nothing to report (and no invite to send)
    const buttons: Btn[] = [];
    if (ordersUrl) buttons.push({ url: ordersUrl, label: "View your order status", style: "pri" });
    if (sampUrl) buttons.push({ url: sampUrl, label: "Track your samples", style: "dark" });
    buttons.push(testTo ? { url: WORKSPACE_URL + "?buyer=login", label: "Sign in to your Buyer Portal", style: "ghost" }
      : (isReg || cfg.invites) ? await portalButton(code, em, reg, "weekly") : { url: WORKSPACE_URL + "?buyer", label: "Open your Buyer Portal", style: "ghost" });
    const intro = ordersUrl && sampUrl ? "Here is this week's update on your orders and samples with us."
      : ordersUrl ? "Here is this week's update on your open orders with us."
      : sampUrl ? "Here is this week's update on your samples with us."
      : notice ? "We have an update to share with you."
      : "Your private Buyer Portal is ready — track samples and orders, approve photos and message your merchant, all in one place.";
    const subject = (testTo ? "[TEST] " : "") + (ordersUrl || sampUrl ? "Your weekly update — Rugs Creation (" + code + ")"
      : notice ? "An update from Rugs Creation (" + code + ")" : "Your Rugs Creation Buyer Portal — create your login");
    const note = isReg ? "Sign in any time to see everything live, approve sample photos and message your merchant." : "Create your login once (takes a minute) to see your orders and samples live any time.";
    const html = emailHtml({ buyer: code, intro, stats: ordersUrl ? statsOf(r.orders) : null, buttons, note, notice });
    if (await sendMail(em, subject, html)) sent.push(em); else skipped.push(em);
  }
  return { status: sent.length ? "sent" : "skipped", reason: sent.length ? "" : (ordersUrl || sampUrl || notice ? "send_failed" : "nothing_new"), to: sent, skipped, orders: r.orders.length, samples: nSamples, notice: !!notice };
}
function istDate(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value || "";
  return { ymd: g("year") + "-" + g("month") + "-" + g("day"), weekday: g("weekday") };
}
let TRANSPORT: any = null;
async function sendMail(to: string, subject: string, html: string): Promise<boolean> {
  const user = Deno.env.get("GMAIL_USER") || Deno.env.get("Gmail") || Deno.env.get("GMAIL");
  const pass = Deno.env.get("GMAIL_APP_PASSWORD");
  if (!user || !pass) throw new Error("Email isn't set up (GMAIL_USER / GMAIL_APP_PASSWORD secrets missing).");
  const { data: row } = await sb.from("deleg_outbox").insert({ to_email: to, subject, header_text: "", message_html: html, task_id: "" }).select("id").maybeSingle();
  if (!TRANSPORT) TRANSPORT = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  try {
    await new Promise<void>((resolve, reject) => TRANSPORT.sendMail({ from: '"Rugs Creation" <' + user + ">", to, subject, html }, (e: any) => (e ? reject(e) : resolve())));
    if (row?.id) await sb.from("deleg_outbox").update({ sent: true, sent_at: new Date().toISOString() }).eq("id", row.id);
    return true;
  } catch (e) {
    console.error("send failed", to, (e as Error).message);
    return false;
  }
}

// ---------------------------------------------------------------- server
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method === "GET") {
      // Drop-in for the Apps Script ?api=orders endpoint (buyer-hub / deleg-admin).
      const u = new URL(req.url);
      if (u.searchParams.get("asset") === "logo.png") {
        const bin = Uint8Array.from(atob(LOGO_PNG_B64), (ch) => ch.charCodeAt(0));
        return new Response(bin, { headers: { ...CORS, "Content-Type": "image/png", "Cache-Control": "public, max-age=604800" } });
      }
      if (u.searchParams.get("api") !== "orders") return json({ ok: false, error: "unknown" }, 404);
      const k = await bridgeKey();
      if (!k || u.searchParams.get("key") !== k) return json({ ok: false, error: "invalid key" }, 403);
      const buyer = String(u.searchParams.get("buyer") || "").trim();
      if (!buyer) return json({ ok: false, error: "buyer required" });
      const r = await ordersForBuyer(buyer);
      return json({ ok: true, orders: stripForBuyer(r.orders), as_of: r.as_of });
    }
    if (req.method !== "POST") return fail("POST only", 405);
    let body: any;
    try { body = await req.json(); } catch { return fail("invalid json"); }
    const action = body?.action;

    // ERP order API (connect / test / map / sync / compare / cron tick) - erp.ts
    const erp = await erpRoute(sb, String(action || ""), body, controller, sheetOrdersForBuyer);
    if (erp) return json(erp.body, erp.status || 200);

    if (action === "boSnapshot") {
      const token = String(body.token || "").trim();
      if (!token) return fail("token required");
      const { data, error } = await sb.from("deleg_buyer_snapshots").select("buyer_code,orders,created_at").eq("token", token).maybeSingle();
      if (error) throw error;
      if (!data) return fail("This link has expired. Please contact us for a new one.", 404);
      const { data: be } = await sb.from("deleg_buyer_emails").select("buyer_name").eq("buyer_code", data.buyer_code).maybeSingle();
      try {
        await sb.from("deleg_buyer_activity").insert({ actor_type: "buyer", actor: "orders-link", buyer_code: data.buyer_code, event: "orders_link_opened", detail: { token: token.slice(0, 8) } });
      } catch (_) { /* best-effort */ }
      return ok({ buyer: data.buyer_code, buyer_name: be?.buyer_name || null, orders: stripForBuyer(data.orders || []), created_at: data.created_at });
    }

    if (action === "boWeeklyTick") {
      const k = await bridgeKey();
      if (!k || body.cron_key !== k) return fail("not allowed", 403);
      const cfg = await getWeekly();
      const now = istDate();
      const hourNow = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(new Date()));
      const dayNow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(now.weekday);
      let week = "";
      if (cfg.run_now) week = cfg.run_now;                                   // "Send now" pressed in the panel
      else if (cfg.enabled && dayNow === cfg.day && hourNow >= cfg.hour) week = now.ymd;
      if (!week) return ok({ skipped: cfg.enabled ? "not due" : "off" });
      const { data: dir, error: dErr } = await sb.from("deleg_buyer_emails").select("buyer_code,email").order("buyer_code");
      if (dErr) throw dErr;
      const { data: doneRows } = await sb.from("deleg_buyer_activity").select("buyer_code").eq("event", "weekly_update").eq("detail->>week", week);
      const done = new Set((doneRows || []).map((x: any) => x.buyer_code));
      const excluded = new Set(cfg.excluded);
      const pending = (dir || []).filter((b: any) => !done.has(b.buyer_code) && !excluded.has(b.buyer_code));
      const batch = pending.slice(0, 8);
      const results: any[] = [];
      for (const b of batch) {
        let res: any;
        try { res = await weeklyForBuyer(b.buyer_code, b.email, cfg); } catch (e) { res = { status: "error", reason: (e as Error).message }; }
        await sb.from("deleg_buyer_activity").insert({ actor_type: "system", actor: "weekly", buyer_code: b.buyer_code, event: "weekly_update", detail: { week, ...res } });
        results.push({ buyer: b.buyer_code, ...res });
      }
      if (cfg.run_now && pending.length - batch.length <= 0) { cfg.run_now = null; await saveWeekly(cfg); }
      return ok({ week, processed: results.length, remaining: pending.length - batch.length, results });
    }

    if (action === "boWeeklyGet" || action === "boWeeklySave" || action === "boWeeklyRunNow" || action === "boWeeklyTest") {
      const who = await controller(body);
      if (!who) return fail("Please sign in again.", 401);
      const cfg = await getWeekly();
      if (action === "boWeeklyGet") {
        const { data: rows } = await sb.from("deleg_buyer_activity").select("at,buyer_code,detail").eq("event", "weekly_update").order("at", { ascending: false }).limit(300);
        const runs: Record<string, any> = {};
        for (const x of rows || []) {
          const w = String(x.detail?.week || "");
          const g = runs[w] || (runs[w] = { week: w, started: x.at, finished: x.at, sent: 0, skipped: 0, errors: 0, emails: 0 });
          if (x.at < g.started) g.started = x.at;
          if (x.at > g.finished) g.finished = x.at;
          if (x.detail?.status === "sent") { g.sent++; g.emails += (x.detail.to || []).length; } else if (x.detail?.status === "error") g.errors++; else g.skipped++;
        }
        const { data: dir } = await sb.from("deleg_buyer_emails").select("buyer_code,buyer_name").order("buyer_code");
        return ok({ settings: cfg, can_edit: who.canEdit, schedule: nextRunText(cfg),
          runs: Object.values(runs).sort((p: any, q: any) => String(q.finished).localeCompare(String(p.finished))).slice(0, 8),
          recent: (rows || []).slice(0, 60).map((x: any) => ({ at: x.at, buyer: x.buyer_code, week: x.detail?.week, status: x.detail?.status, reason: x.detail?.reason || "", to: x.detail?.to || [], orders: x.detail?.orders, samples: x.detail?.samples })),
          buyers: (dir || []).map((b: any) => ({ code: b.buyer_code, name: b.buyer_name || "" })) });
      }
      if (!who.canEdit) return fail("Only admins can change the auto email. Ask an admin to give you the Buyer Order Dashboard rights.", 403);
      if (action === "boWeeklySave") {
        const inS = body.settings || {};
        const next: WeeklySettings = {
          enabled: !!inS.enabled,
          day: Math.min(6, Math.max(0, Math.floor(Number(inS.day ?? cfg.day)))),
          hour: Math.min(22, Math.max(6, Math.floor(Number(inS.hour ?? cfg.hour)))),
          orders: inS.orders !== false, samples: inS.samples !== false, invites: inS.invites !== false,
          excluded: Array.isArray(inS.excluded) ? inS.excluded.map(String).slice(0, 500) : cfg.excluded,
          run_now: cfg.run_now || null,
          notice: cfg.notice || null,   // the one-time notice is set on the server only; keep it
        };
        await saveWeekly(next);
        await sb.from("deleg_buyer_activity").insert({ actor_type: "staff", actor: who.who, event: "weekly_settings_changed", detail: { ...next } });
        return ok({ settings: next, schedule: nextRunText(next) });
      }
      if (action === "boWeeklyRunNow") {
        if (cfg.run_now) return ok({ already: true, run: cfg.run_now });
        cfg.run_now = "manual-" + new Date().toISOString().slice(0, 16);
        await saveWeekly(cfg);
        await sb.from("deleg_buyer_activity").insert({ actor_type: "staff", actor: who.who, event: "weekly_run_now", detail: { run: cfg.run_now } });
        return ok({ run: cfg.run_now });
      }
      // boWeeklyTest: the exact email one buyer would get, sent only to the given address
      const code = String(body.buyer || "").trim(), to = parseEmails(body.to)[0];
      if (!code || !to) return fail("Pick a buyer and enter your email.");
      const res = await weeklyForBuyer(code, "", { ...cfg, invites: true }, to);
      return ok(res);
    }

    const me = await requester(body?.requester_doc_id, body?.session_token);
    if (!me) return sessionFail();

    switch (action) {
      case "boBuyers": {
        const { data, error } = await sb.from("deleg_buyer_emails").select("buyer_code,buyer_name,email").order("buyer_code");
        if (error) throw error;
        const { data: meta } = await sb.from("ppc_sheets").select("updated_at").eq("key", KEYS.master).maybeSingle();
        return ok({ buyers: (data || []).map((b: any) => ({ code: b.buyer_code, name: b.buyer_name || "", email: b.email || "" })), as_of: meta?.updated_at || null });
      }
      case "boOrders": {
        const buyer = String(body.buyer || "").trim();
        if (!buyer) return fail("buyer required");
        return ok(await ordersForBuyer(buyer));
      }
      case "boEmail": {
        const buyer = String(body.buyer || "").trim();
        if (!buyer) return fail("buyer required");
        let toList = parseEmails(body.to);
        const ccList = parseEmails(body.cc);
        if (!toList.length) {
          if (body.to) return fail("Please enter at least one valid email address.");
          const { data: be } = await sb.from("deleg_buyer_emails").select("email").eq("buyer_code", buyer).maybeSingle();
          toList = parseEmails(be?.email);
          if (!toList.length) return ok({ skipped: "no_email" });
        }
        const r = await ordersForBuyer(buyer);
        if (!r.orders.length) {
          if (body.skip_empty) return ok({ skipped: "no_orders" });
          return fail("This buyer has no open orders to send.");
        }
        const url = await saveSnapshot(buyer, r.orders);
        const sampUrl = await samplingLink(buyer);
        const reg = await registeredEmails(buyer);
        const subject = "Your Orders — Rugs Creation (" + buyer + ")";
        let sent = 0;
        for (const addr of toList.concat(ccList)) {
          const buttons: Btn[] = [{ url, label: "View your order status", style: "pri" }];
          if (sampUrl) buttons.push({ url: sampUrl, label: "Track your samples", style: "dark" });
          // CC'd people (often our own staff) get the portal sign-in page, never a buyer invite.
          buttons.push(toList.includes(addr) ? await portalButton(buyer, addr, reg, me.doc_id) : { url: WORKSPACE_URL + "?buyer=login", label: "Open the Buyer Portal", style: "ghost" });
          const html = emailHtml({ buyer, intro: "Your live order status is ready to view.", stats: statsOf(r.orders), buttons,
            note: reg.has(addr.toLowerCase()) ? "Sign in any time to see everything live, approve sample photos and message your merchant." : "Create your login once to see your orders and samples live any time." });
          if (await sendMail(addr, subject, html)) sent++;
        }
        if (!sent) return fail("The email could not be sent. Please try again in a minute.", 502);
        try {
          await sb.from("deleg_buyer_activity").insert({ actor_type: "staff", actor: me.doc_id, buyer_code: buyer, event: "orders_emailed", detail: { to: toList, cc: ccList, items: r.orders.length } });
        } catch (_) { /* best-effort */ }
        return ok({ to: toList, cc: ccList, sent, url });
      }
      default:
        return fail("unknown action");
    }
  } catch (err) {
    console.error("buyer-orders-api error", err);
    return fail((err as any)?.message || String(err), 500);
  }
});
