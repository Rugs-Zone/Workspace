// erp.ts - Buyer Order Dashboard reads the ERP's order API (PULL) instead of the Google-Sheet copies.
// 14 Dec 2026. Tables (RLS on, no grants, service role only): bo_erp_config (one row), bo_erp_secret (the key /
// token / password - never sent back to any page, never logged), bo_erp_orders (unique buyer_code+so_no+line_no),
// bo_erp_sync_log. pg_cron "bo-erp-sync-tick" calls boErpTick every 5 min; a sync runs when the admin's
// interval (5/15/30/60 min) has passed. A failed sync keeps the last good rows and records the error.
// Actions (all need controller().canEdit = Workspace admin / "buyerorder" manager / Buyer Admin super):
//   boErpGet, boErpSave {config, secret?}, boErpTest {config?, secret?}, boErpSyncNow, boErpCompare {buyer}
//   boErpTick {cron_key}  (cron only)
type SB = any;
export const OUR_FIELDS: [string, string][] = [
  ["buyer_code", "Buyer code *"], ["so_no", "SO / IO no. *"], ["po_no", "Buyer PO no."], ["line_no", "Line no."],
  ["sku", "Style / SKU"], ["description", "Description"], ["qty", "Qty"], ["unit", "Unit"], ["value", "Value"],
  ["order_date", "Order date"], ["ship_date", "Ship date"], ["shipped_qty", "Shipped qty"], ["status", "Status"],
  ["stage_yarn", "Stage: yarn / fabric"], ["stage_dyeing", "Stage: dyeing"], ["stage_weaving", "Stage: weaving / tufting"],
  ["stage_stitching", "Stage: stitching"], ["stage_latexing", "Stage: latexing"], ["stage_packing", "Stage: packing"],
];
const FIELD_KEYS = new Set(OUR_FIELDS.map((f) => f[0]));
const PAGE_TIMEOUT_MS = 30000, MAX_PAGES = 300, MAX_BYTES = 25 * 1024 * 1024, SYNC_BUDGET_MS = 120000;

export function getPath(o: any, path: string): any {
  if (!path) return o;
  let cur = o;
  for (const k of String(path).split(".")) { if (cur == null) return undefined; cur = cur[k]; }
  return cur;
}
// first array of objects anywhere in the answer (for "where the rows are" when it is not filled in yet)
function findRows(o: any, path = "", depth = 0): { path: string; rows: any[] } | null {
  if (Array.isArray(o)) return o.length && typeof o[0] === "object" ? { path, rows: o } : (depth === 0 ? { path, rows: o } : null);
  if (!o || typeof o !== "object" || depth > 4) return null;
  for (const k of Object.keys(o)) { const r = findRows(o[k], path ? path + "." + k : k, depth + 1); if (r) return r; }
  return null;
}
function fieldsOf(rows: any[]): string[] {
  const set = new Set<string>();
  for (const r of rows.slice(0, 20)) {
    if (!r || typeof r !== "object") continue;
    for (const k of Object.keys(r)) {
      const v = r[k];
      if (v && typeof v === "object" && !Array.isArray(v)) for (const k2 of Object.keys(v)) set.add(k + "." + k2);
      else set.add(k);
    }
  }
  return [...set];
}

// ---- only public internet addresses: no localhost / private / link-local / metadata hosts
export function safeUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(String(raw || "").trim()); } catch { throw new Error("The API URL is not a valid web address."); }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("The API URL must start with https://");
  if (u.username || u.password) throw new Error("Put the user and password under Sign-in, not inside the URL.");
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const bad = h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || h === "0.0.0.0" ||
    /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h) || h === "::1" || /^f[cd][0-9a-f]{2}:/.test(h) || /^fe80:/.test(h) || /^\d+$/.test(h);
  if (bad) throw new Error("The API URL must be a public internet address (not a local or private network one).");
  return u;
}

type Cfg = any;
type Secret = { key?: string; token?: string; pass?: string };
function authHeaders(cfg: Cfg, s: Secret): Record<string, string> {
  const h: Record<string, string> = { "Accept": "application/json" };
  if (cfg.auth_type === "header") { if (!cfg.header_name || !s.key) throw new Error("Header name and API key are needed for this sign-in type."); h[String(cfg.header_name).trim()] = s.key; }
  else if (cfg.auth_type === "bearer") { if (!s.token) throw new Error("A bearer token is needed for this sign-in type."); h["Authorization"] = "Bearer " + s.token; }
  else if (cfg.auth_type === "basic") { if (!cfg.basic_user || !s.pass) throw new Error("User and password are needed for this sign-in type."); h["Authorization"] = "Basic " + btoa(cfg.basic_user + ":" + s.pass); }
  return h;
}
async function fetchJson(url: string, init: RequestInit): Promise<{ status: number; json: any; ms: number }> {
  const t0 = Date.now();
  let target = url;
  for (let hop = 0; hop < 4; hop++) {
    safeUrl(target);
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), PAGE_TIMEOUT_MS);
    let res: Response;
    try { res = await fetch(target, { ...init, redirect: "manual", signal: ac.signal }); }
    catch (e) { clearTimeout(tm); throw new Error((e as Error).name === "AbortError" ? "The ERP did not answer within 30 seconds." : "Could not reach the ERP: " + (e as Error).message); }
    clearTimeout(tm);
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { target = new URL(res.headers.get("location")!, target).toString(); continue; }
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new Error("The ERP answer is larger than 25 MB for one page - turn on paging.");
    const text = new TextDecoder().decode(buf);
    if (!res.ok) throw Object.assign(new Error("The ERP answered HTTP " + res.status + (text ? ": " + text.slice(0, 160).replace(/\s+/g, " ") : "")), { status: res.status });
    try { return { status: res.status, json: JSON.parse(text), ms: Date.now() - t0 }; }
    catch { throw new Error("The ERP answer is not JSON (it starts with: " + text.slice(0, 60).replace(/\s+/g, " ") + ")"); }
  }
  throw new Error("The ERP sent too many redirects.");
}
// one page request (page = 1,2,3... for page paging; nextUrl for next-link paging)
function buildReq(cfg: Cfg, s: Secret, page: number, nextUrl?: string): { url: string; init: RequestInit } {
  const headers = authHeaders(cfg, s);
  const params: Record<string, any> = { ...(cfg.params && typeof cfg.params === "object" ? cfg.params : {}) };
  if (cfg.paging === "page") { params[cfg.page_param || "page"] = page; params[cfg.per_page_param || "per_page"] = Number(cfg.per_page) || 100; }
  if (nextUrl) return { url: nextUrl, init: { method: cfg.method === "POST" ? "POST" : "GET", headers, ...(cfg.method === "POST" ? { body: JSON.stringify(params) } : {}) } };
  const u = safeUrl(cfg.url);
  if (cfg.method === "POST") { headers["Content-Type"] = "application/json"; return { url: u.toString(), init: { method: "POST", headers, body: JSON.stringify(params) } }; }
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  return { url: u.toString(), init: { method: "GET", headers } };
}
// ---- Jet66 buyer-order-status: stage codes (na/plan/part/done) sit under columns named Yarn, Weaving etc.
// Turn each row into flat fields that match the dashboard's Sheet columns.
export function jet66Rows(json: any): any[] | null {
  const d = json?.data;
  if (!d || !Array.isArray(d.columns) || !Array.isArray(d.rows)) return null;
  const id: Record<string, string> = {};
  for (const c of d.columns) id[c.name] = c.id;
  for (const n of ["Yarn", "Weaving", "Packing"]) if (!id[n]) throw new Error('Jet66 answer has no "' + n + '" column.');
  return d.rows.map((r: any) => {
    const st = (...names: string[]) => {
      // Only a step with figures (qty) counts; no figures = N/A (16 Dec 2026)
      const v = names.filter((n) => { const q = r.stage_qty?.[id[n]]; return Number(q?.t) > 0 || Number(q?.r) > 0; }).map((n) => r.stages?.[id[n]]).filter((x) => x && x !== "na");
      if (!v.length) return "N/A";
      if (v.every((x) => x === "done")) return "Completed";
      return v.some((x) => x === "done" || x === "part") ? "Running" : "plan";
    };
    return {
      ...r, jet66: true,
      value: Math.round((Number(r.qty) || 0) * (Number(r.rate) || 0) * 100) / 100,
      st_yarn: st("Yarn", "Fabric"), st_dyeing: st("Yarn Dyeing", "Fabric Dyeing"), st_weaving: st("Weaving"),
      st_stitching: st("Stitching"), st_latexing: st("Latex"), st_packing: st("Packing"),
      latex_rcvd: Number(r.stage_qty?.[id["Latex"]]?.r) || 0, packing_rcvd: Number(r.stage_qty?.[id["Packing"]]?.r) || 0,
    };
  });
}
// Dashboard ship date is the Ex-India date = ERP ship date + 20 days (same as MasterData column DL).
const exIndia = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 20 * 86400000).toISOString().slice(0, 10) : null);
function jet66Fields(raw: any, stitch: boolean, latex: boolean, packing: string) {
  return {
    buyer_article_no: String(raw.buyer_article ?? ""),
    produced_qty: Number(raw.produced) || 0,
    latex_qty: latex ? Number(raw.latex_rcvd) || 0 : "N/A",
    packing_qty: packing === "N/A" ? "N/A" : Number(raw.packing_rcvd) || 0,
    packaging_status: raw.packaging === "Received" ? "In-House" : raw.packaging === "Ordered" || raw.packaging === "Partial" ? "Ordered" : "Pending",
    container_booking_status: raw.container && raw.container !== "Not Started" ? "Requested" : "Not Started",
  };
}

function rowsOf(cfg: Cfg, json: any): { rows: any[]; path: string } {
  const j = jet66Rows(json);
  if (j) return { rows: j, path: "data.rows" };
  if (cfg.rows_path) { const r = getPath(json, cfg.rows_path); if (!Array.isArray(r)) throw new Error('No list of rows at "' + cfg.rows_path + '" in the ERP answer.'); return { rows: r, path: cfg.rows_path }; }
  const f = findRows(json); if (!f) throw new Error("No list of rows found in the ERP answer - fill in \"where the rows are\".");
  return f;
}
async function pullAll(cfg: Cfg, s: Secret): Promise<{ rows: any[]; pages: number }> {
  const t0 = Date.now(); const all: any[] = []; let pages = 0; let next: string | undefined;
  for (let p = 1; p <= MAX_PAGES; p++) {
    if (Date.now() - t0 > SYNC_BUDGET_MS) throw new Error("The ERP took longer than 2 minutes for all pages (" + pages + " pages read). Nothing was changed.");
    const rq = buildReq(cfg, s, p, next);
    const { json } = await fetchJson(rq.url, rq.init);
    const { rows } = rowsOf(cfg, json); pages++; all.push(...rows);
    if (cfg.paging === "page") { if (rows.length < (Number(cfg.per_page) || 100) || !rows.length) break; }
    else if (cfg.paging === "next") {
      const n = cfg.next_path ? getPath(json, cfg.next_path) : null;
      if (!n || typeof n !== "string") break;
      next = new URL(n, cfg.url).toString();
    } else break;
    if (p === MAX_PAGES) throw new Error("More than " + MAX_PAGES + " pages - check the paging settings. Nothing was changed.");
  }
  return { rows: all, pages };
}

// ---- map one ERP row to our fields
const str = (v: any) => (v == null ? "" : String(typeof v === "object" ? JSON.stringify(v) : v).trim());
const num = (v: any) => { if (v === "" || v == null) return null; const n = Number(String(v).replace(/[, ]/g, "")); return isNaN(n) ? null : n; };
function day(v: any): string | null {
  const s = str(v); if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + "-" + m[2] + "-" + m[3];
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/); if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"); // DD/MM/YYYY (India)
  const d = new Date(s); return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}
export function mapRow(raw: any, mp: Record<string, string>) {
  const g = (f: string) => (mp[f] ? getPath(raw, mp[f]) : undefined);
  return {
    buyer_code: str(g("buyer_code")), so_no: str(g("so_no")), line_no: str(g("line_no")),
    po_no: str(g("po_no")) || null, sku: str(g("sku")) || null, description: str(g("description")) || null,
    qty: num(g("qty")), unit: str(g("unit")) || null, value: num(g("value")),
    order_date: day(g("order_date")), ship_date: day(g("ship_date")), shipped_qty: num(g("shipped_qty")), status: str(g("status")) || null,
    stages: { yarn: str(g("stage_yarn")), dyeing: str(g("stage_dyeing")), weaving: str(g("stage_weaving")), stitching: str(g("stage_stitching")), latexing: str(g("stage_latexing")), packing: str(g("stage_packing")) },
    raw,
  };
}

// ---- config / secret
async function getCfg(sb: SB): Promise<Cfg> {
  const { data, error } = await sb.from("bo_erp_config").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  return data || { id: 1, method: "GET", auth_type: "none", params: {}, paging: "none", mapping: {}, interval_min: 15, source: "sheets" };
}
async function getSecret(sb: SB): Promise<Secret> {
  const { data } = await sb.from("bo_erp_secret").select("secret").eq("id", 1).maybeSingle();
  try { return data?.secret ? JSON.parse(data.secret) : {}; } catch { return {}; }
}
function publicCfg(c: Cfg, s: Secret) {
  const { cron_key: _k, ...rest } = c;
  return { ...rest, secret_saved: { key: !!s.key, token: !!s.token, pass: !!s.pass } };
}
function cleanCfg(inC: any, cur: Cfg): Cfg {
  const pick = (v: any, ok: string[], d: string) => (ok.includes(v) ? v : d);
  let params: any = inC.params ?? cur.params ?? {};
  if (typeof params === "string") { const t = params.trim(); if (!t) params = {}; else { try { params = JSON.parse(t); } catch { throw new Error("Request body / params must be JSON, e.g. {\"status\":\"open\"}"); } } }
  if (!params || typeof params !== "object" || Array.isArray(params)) throw new Error("Request body / params must be a JSON object.");
  const mapping: Record<string, string> = {};
  for (const [k, v] of Object.entries(inC.mapping ?? cur.mapping ?? {})) if (FIELD_KEYS.has(k) && v) mapping[k] = String(v).slice(0, 200);
  const out: Cfg = {
    url: String(inC.url ?? cur.url ?? "").trim().slice(0, 2000) || null,
    method: pick(inC.method ?? cur.method, ["GET", "POST"], "GET"),
    auth_type: pick(inC.auth_type ?? cur.auth_type, ["none", "header", "bearer", "basic"], "none"),
    header_name: String(inC.header_name ?? cur.header_name ?? "").trim().slice(0, 100) || null,
    basic_user: String(inC.basic_user ?? cur.basic_user ?? "").trim().slice(0, 200) || null,
    params, paging: pick(inC.paging ?? cur.paging, ["none", "page", "next"], "none"),
    page_param: String(inC.page_param ?? cur.page_param ?? "page").trim().slice(0, 60) || "page",
    per_page_param: String(inC.per_page_param ?? cur.per_page_param ?? "per_page").trim().slice(0, 60) || "per_page",
    per_page: Math.min(5000, Math.max(1, Math.floor(Number(inC.per_page ?? cur.per_page ?? 100)) || 100)),
    next_path: String(inC.next_path ?? cur.next_path ?? "").trim().slice(0, 200) || null,
    rows_path: String(inC.rows_path ?? cur.rows_path ?? "").trim().slice(0, 200) || null,
    mapping,
    interval_min: [5, 15, 30, 60].includes(Number(inC.interval_min)) ? Number(inC.interval_min) : (cur.interval_min || 15),
    source: pick(inC.source ?? cur.source, ["sheets", "erp"], "sheets"),
  };
  if (out.url) safeUrl(out.url);
  if (out.auth_type === "header" && out.header_name && !/^[A-Za-z0-9-]+$/.test(out.header_name)) throw new Error("Header name may contain only letters, digits and dashes.");
  return out;
}

// ---- sync
export async function runSync(sb: SB, by: string): Promise<any> {
  const cfg = await getCfg(sb);
  const t0 = Date.now(); const start = new Date().toISOString();
  if (cfg.last_sync_at && Date.now() - new Date(cfg.last_sync_at).getTime() < 45000 && by !== "test") return { busy: true };
  await sb.from("bo_erp_config").update({ last_sync_at: start }).eq("id", 1);
  const log = async (ok: boolean, x: any) => {
    await sb.from("bo_erp_sync_log").insert({ by, ok, pages: x.pages ?? null, fetched: x.fetched ?? null, upserted: x.upserted ?? null, removed: x.removed ?? null, ms: Date.now() - t0, error: x.error ?? null });
    await sb.from("bo_erp_config").update(ok ? { last_ok_at: new Date().toISOString(), last_rows: x.upserted, last_error: null } : { last_error: x.error }).eq("id", 1);
  };
  try {
    if (!cfg.url) throw new Error("No API URL saved yet.");
    const mp = cfg.mapping || {};
    if (!mp.buyer_code || !mp.so_no) throw new Error("Map at least Buyer code and SO / IO no. before syncing.");
    const { rows, pages } = await pullAll(cfg, await getSecret(sb));
    const byKey = new Map<string, any>(); let skipped = 0;
    for (const r of rows) {
      const m = mapRow(r, mp);
      if (!m.buyer_code || !m.so_no) { skipped++; continue; }
      byKey.set(m.buyer_code + "\u0001" + m.so_no + "\u0001" + m.line_no, { ...m, synced_at: start, removed: false, removed_at: null });
    }
    const list = [...byKey.values()];
    if (!list.length) throw new Error("The ERP gave " + rows.length + " rows but none had a buyer code and SO no. - the last good data was kept.");
    for (let i = 0; i < list.length; i += 500) {
      const { error } = await sb.from("bo_erp_orders").upsert(list.slice(i, i + 500), { onConflict: "buyer_code,so_no,line_no" });
      if (error) throw new Error("Saving rows failed: " + error.message);
    }
    const { data: gone, error: gErr } = await sb.from("bo_erp_orders").update({ removed: true, removed_at: new Date().toISOString() }).lt("synced_at", start).eq("removed", false).select("so_no");
    if (gErr) throw new Error("Marking removed lines failed: " + gErr.message);
    const res = { pages, fetched: rows.length, upserted: list.length, removed: (gone || []).length, skipped };
    await log(true, res);
    return { ok: true, ...res, ms: Date.now() - t0 };
  } catch (e) {
    const msg = String((e as Error).message || e).slice(0, 500);
    await log(false, { error: msg });
    return { ok: false, error: msg };
  }
}

// ---- ERP rows in the same shape the dashboard / buyer portal already draw
function stage(v: string, optional: boolean) {
  const s = String(v || "").trim();
  if (!s) return optional ? { applies: false, status: "N/A" } : { applies: true, status: "Not Started" };
  if (/^(n\/?a|na|not applicable|-|no)$/i.test(s)) return { applies: false, status: "N/A" };
  if (/complet|done|finish|closed|^yes$|^100/i.test(s)) return { applies: true, status: "Completed" };
  if (/run|progress|start|partial|wip|ongoing/i.test(s)) return { applies: true, status: "Running" };
  return { applies: true, status: "Not Started" };
}
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmt = (iso: string | null) => (iso ? iso.slice(8, 10) + "-" + MON[+iso.slice(5, 7) - 1] + "-" + iso.slice(0, 4) : "");
const CLOSED = /cancel|closed|shipped|dispatched|invoiced|complete/i;
export async function erpOrders(sb: SB, buyer: string) {
  const all: any[] = []; let from = 0;
  for (;;) {
    const { data, error } = await sb.from("bo_erp_orders").select("*").eq("buyer_code", buyer).eq("removed", false).order("so_no").range(from, from + 999);
    if (error) throw error;
    all.push(...(data || [])); if (!data || data.length < 1000) break; from += 1000;
  }
  const out: any[] = [];
  for (const r of all) {
    const qty = Number(r.qty) || 0, shipped = Number(r.shipped_qty) || 0, bal = qty - shipped;
    if (r.status && CLOSED.test(r.status)) continue;            // same rule as "Ship date Actual" filled = not open
    if (qty > 0 && bal <= 0) continue;
    const st = r.stages || {};
    const yarn = stage(st.yarn, false), dyeing = stage(st.dyeing, false), weaving = stage(st.weaving, false);
    const stitching = stage(st.stitching, true), latexing = stage(st.latexing, true), packing = stage(st.packing, false);
    const ap = [yarn, dyeing, weaving, stitching, latexing, packing].filter((s) => s.applies);
    const pct = ap.length ? Math.round(ap.filter((s) => s.status === "Completed").length / ap.length * 100) : 0;
    const raw = r.raw || {};
    const shipIso: string | null = raw.jet66 ? exIndia(r.ship_date) : r.ship_date;
    out.push({
      buyer_po: r.po_no || "", io: r.so_no, sku: r.sku || "", buyer_article_no: r.sku || "", category: r.description || "",
      qty, value: Number(r.value) || 0, shipped_qty: shipped, balance_qty: bal > 0 ? bal : 0,
      purchase_yarn: yarn.status, dyeing_status: dyeing.status, weaving_status: weaving.status, produced_qty: 0,
      stitch_applies: stitching.applies, stitching_status: stitching.status, latex_applies: latexing.applies, latexing_status: latexing.status,
      latex_qty: latexing.applies ? 0 : "N/A", packing_status: packing.status, packing_qty: 0, packaging_status: "Pending",
      inspection_date: "", container_booking_status: "Not Started",
      ship_date: fmt(shipIso), ship_date_iso: shipIso || "", progress_pct: pct, order_status: pct >= 100 ? "Completed" : "Pending",
      line_no: r.line_no || "", unit: r.unit || "", source: "erp",
      ...(raw.jet66 ? jet66Fields(raw, stitching.applies, latexing.applies, packing.status) : {}),
    });
  }
  const c = await getCfg(sb);
  return { orders: out, as_of: c.last_ok_at, source: "erp", erp_warning: c.last_error ? "The last ERP sync failed (" + c.last_error.slice(0, 160) + "). Showing the last good data from " + (c.last_ok_at || "never") + "." : null };
}
export async function erpSource(sb: SB): Promise<string> {
  const { data } = await sb.from("bo_erp_config").select("source").eq("id", 1).maybeSingle();
  return data?.source === "erp" ? "erp" : "sheets";
}

// ---- actions
export async function erpRoute(sb: SB, action: string, body: any, controller: (b: any) => Promise<any>, sheetOrders: (b: string) => Promise<any>): Promise<any | null> {
  if (action === "boErpTick") {
    const cfg = await getCfg(sb);
    if (!body.cron_key || body.cron_key !== cfg.cron_key) return { status: 403, body: { ok: false, error: "not allowed" } };
    if (!cfg.url || !cfg.mapping?.buyer_code || !cfg.mapping?.so_no) return { body: { ok: true, data: { skipped: "not set up" } } };
    const due = !cfg.last_sync_at || Date.now() - new Date(cfg.last_sync_at).getTime() >= (cfg.interval_min || 15) * 60000 - 30000;
    if (!due) return { body: { ok: true, data: { skipped: "not due" } } };
    return { body: { ok: true, data: await runSync(sb, "auto") } };
  }
  if (!/^boErp(Get|Save|Test|SyncNow|Compare)$/.test(action)) return null;
  try { return await panelAction(sb, action, body, controller, sheetOrders); }
  catch (e) { return { status: 400, body: { ok: false, error: String((e as Error).message || e).slice(0, 300) } }; }   // bad URL / JSON etc. -> plain message
}
async function panelAction(sb: SB, action: string, body: any, controller: (b: any) => Promise<any>, sheetOrders: (b: string) => Promise<any>): Promise<any> {
  const who = await controller(body);
  if (!who) return { status: 401, body: { ok: false, error: "Please sign in again." } };
  if (!who.canEdit) return { status: 403, body: { ok: false, error: "Only Workspace admins and people with the Buyer Order Dashboard right can connect the ERP API." } };
  const cfg = await getCfg(sb), sec = await getSecret(sb);
  const okb = (data: any) => ({ body: { ok: true, data } });
  if (action === "boErpGet") {
    const { data: log } = await sb.from("bo_erp_sync_log").select("at,by,ok,pages,fetched,upserted,removed,ms,error").order("at", { ascending: false }).limit(15);
    const { count } = await sb.from("bo_erp_orders").select("so_no", { count: "exact", head: true }).eq("removed", false);
    return okb({ config: publicCfg(cfg, sec), fields: OUR_FIELDS, log: log || [], rows_now: count || 0 });
  }
  if (action === "boErpSave") {
    const next = cleanCfg(body.config || {}, cfg);
    if (next.source === "erp" && cfg.source !== "erp" && !cfg.last_ok_at) return { status: 400, body: { ok: false, error: "Run a good sync first - then switch the order data source to ERP." } };
    const { error } = await sb.from("bo_erp_config").update({ ...next, updated_by: who.who, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) throw error;
    const s = body.secret && typeof body.secret === "object" ? body.secret : null;
    if (s && (s.key || s.token || s.pass)) {
      const merged: Secret = { ...sec };
      for (const k of ["key", "token", "pass"] as const) if (typeof s[k] === "string" && s[k].trim()) merged[k] = s[k].trim().slice(0, 4000);
      const { error: e2 } = await sb.from("bo_erp_secret").upsert({ id: 1, secret: JSON.stringify(merged), updated_by: who.who, updated_at: new Date().toISOString() });
      if (e2) throw e2;
    }
    await sb.from("deleg_buyer_activity").insert({ actor_type: "staff", actor: who.who, event: "erp_settings_changed", detail: { url_host: next.url ? new URL(next.url).host : null, auth_type: next.auth_type, paging: next.paging, source: next.source, interval_min: next.interval_min, secret_replaced: !!(s && (s.key || s.token || s.pass)) } });
    return okb({ config: publicCfg(await getCfg(sb), await getSecret(sb)) });
  }
  if (action === "boErpTest") {
    const draft = { ...cfg, ...cleanCfg(body.config || {}, cfg) };
    const s: Secret = { ...sec };
    if (body.secret && typeof body.secret === "object") for (const k of ["key", "token", "pass"] as const) if (typeof body.secret[k] === "string" && body.secret[k].trim()) s[k] = body.secret[k].trim();
    if (!draft.url) return { status: 400, body: { ok: false, error: "Enter the API URL first." } };
    try {
      const rq = buildReq(draft, s, 1);
      const { status, json, ms } = await fetchJson(rq.url, rq.init);
      const { rows, path } = rowsOf(draft, json);
      const cut = (o: any) => JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === "string" && v.length > 200 ? v.slice(0, 200) + "…" : v)));
      const next = draft.paging === "next" && draft.next_path ? getPath(json, draft.next_path) : null;
      return okb({ status, ms, rows_on_page: rows.length, rows_path: path, sample: rows.slice(0, 3).map(cut), fields: fieldsOf(rows), next_link: typeof next === "string" ? next : null, top_keys: json && typeof json === "object" && !Array.isArray(json) ? Object.keys(json).slice(0, 30) : [] });
    } catch (e) { return okb({ error: (e as Error).message, status: (e as any).status || null }); }
  }
  if (action === "boErpSyncNow") {
    const r = await runSync(sb, String(who.who));
    if (r.busy) return { status: 409, body: { ok: false, error: "A sync started less than a minute ago - wait a moment." } };
    return okb(r);
  }
  // boErpCompare: one buyer, Sheet copy vs ERP table, per buyer PO
  const buyer = String(body.buyer || "").trim();
  if (!buyer) return { status: 400, body: { ok: false, error: "Pick a buyer." } };
  const [sh, er] = await Promise.all([sheetOrders(buyer), erpOrders(sb, buyer)]);
  const agg = (list: any[]) => { const m: Record<string, { lines: number; qty: number; shipped: number }> = {}; for (const o of list) { const k = String(o.buyer_po || "(no PO)").trim() || "(no PO)"; const g = m[k] || (m[k] = { lines: 0, qty: 0, shipped: 0 }); g.lines++; g.qty += Number(o.qty) || 0; g.shipped += Number(o.shipped_qty) || 0; } return m; };
  const a = agg(sh.orders), b = agg(er.orders);
  const pos = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  const rows = pos.map((p) => ({ po: p, sheet: a[p] || null, erp: b[p] || null, same: !!(a[p] && b[p] && a[p].qty === b[p].qty && a[p].lines === b[p].lines) }));
  return okb({ buyer, sheet: { lines: sh.orders.length, qty: sh.orders.reduce((s: number, o: any) => s + (Number(o.qty) || 0), 0), as_of: sh.as_of },
    erp: { lines: er.orders.length, qty: er.orders.reduce((s: number, o: any) => s + (Number(o.qty) || 0), 0), as_of: er.as_of }, rows, matching: rows.filter((r) => r.same).length });
}
