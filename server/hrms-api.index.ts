import { createClient } from "jsr:@supabase/supabase-js@2";

/* HRMS (hr.jet66.cloud) read-only sync for Rugs Zone — 18 Dec 2026.
   Tables (RLS on, no grants): hr_config, hr_secret, hr_employees, hr_attendance, hr_punches, hr_sync_log.
   The Client-Id / Client-Secret live in hr_secret and are never sent to a page or logged.
   Admins may change anything; people with "hrms" in visible_modules may only read. */

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const ok = (d: unknown) => new Response(JSON.stringify({ ok: true, ...(d as object) }), { headers: CORS });
const fail = (m: string, s = 400) => new Response(JSON.stringify({ ok: false, error: m }), { status: s, headers: CORS });

async function sha256(s: string) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
const istDate = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const addDays = (ymd: string, n: number) => new Date(Date.parse(ymd + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/* ---------- reading the HRMS ---------- */
async function cfg() { const { data } = await sb.from("hr_config").select("*").eq("id", 1).single(); return data as any; }
async function creds() { const { data } = await sb.from("hr_secret").select("client_id,client_secret").eq("id", 1).single(); return data as any; }

async function hrGet(c: any, k: any, path: string, params: Record<string, string> = {}) {
  if (!k?.client_id || !k?.client_secret) throw new Error("Client-Id / Client-Secret are not saved yet.");
  if (!path.startsWith("/")) throw new Error("Path must start with /");
  const u = new URL(String(c.base_url).replace(/\/+$/, "") + path);
  if (u.protocol !== "https:") throw new Error("HRMS address must be https");
  for (const [a, b] of Object.entries(params)) if (!u.searchParams.has(a)) u.searchParams.set(a, b);
  const r = await fetch(u.toString(), { headers: { "X-Client-Id": k.client_id, "X-Client-Secret": k.client_secret, Accept: "application/json" } });
  const text = await r.text();
  let j: any = null; try { j = JSON.parse(text); } catch (_e) { /* not json */ }
  if (!r.ok) throw new Error(`HRMS answered ${r.status}${j?.error ? ": " + (typeof j.error === "string" ? j.error : JSON.stringify(j.error)).slice(0, 200) : ""}`);
  if (j === null) throw new Error("HRMS did not answer with JSON (check the address and path).");
  return j;
}
/* the list of rows inside a reply: the reply itself, or the first array-valued key */
function rowsOf(j: any): any[] {
  if (Array.isArray(j)) return j;
  if (j && typeof j === "object") {
    for (const key of ["data", "items", "rows", "results", "employees", "attendance", "punches", "records"]) if (Array.isArray(j[key])) return j[key];
    for (const v of Object.values(j)) if (Array.isArray(v)) return v as any[];
    if (j.data && typeof j.data === "object") return rowsOf(j.data);
  }
  return [];
}
/* every page: page=N&per_page=200, stops on an empty page or when the server repeats a page */
async function hrAll(c: any, k: any, path: string, params: Record<string, string> = {}) {
  const out: any[] = []; let pages = 0; let prevFirst = "";
  for (let p = 1; p <= 60; p++) {
    const rows = rowsOf(await hrGet(c, k, path, { ...params, page: String(p), per_page: "200" }));
    pages++;
    if (!rows.length) break;
    const first = JSON.stringify(rows[0]);
    if (first === prevFirst) break;
    prevFirst = first; out.push(...rows);
    if (rows.length < 200 && p === 1 && rows.length < 20) break;
  }
  return { rows: out, pages };
}

/* ---------- reading one row, whatever the field names are ---------- */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function pick(o: any, names: string[]): any {
  if (!o || typeof o !== "object") return undefined;
  const map: Record<string, string> = {}; for (const key of Object.keys(o)) map[norm(key)] = key;
  for (const n of names) { const key = map[norm(n)]; if (key !== undefined && o[key] !== null && o[key] !== "") return o[key]; }
  return undefined;
}
const S = (v: any) => (v === undefined || v === null ? null : String(v).trim() || null);
function ymd(v: any): string | null {
  const s = S(v); if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}
function ts(v: any): string | null {
  const s = S(v); if (!s) return null;
  if (/^\d{10}$/.test(s)) return new Date(Number(s) * 1000).toISOString();
  if (/^\d{13}$/.test(s)) return new Date(Number(s)).toISOString();
  let t = s;
  const m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})[ T](\d{1,2}:\d{2}(:\d{2})?)/);
  if (m) t = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${m[4].length === 4 ? "0" + m[4] : m[4]}`;
  else t = s.replace(" ", "T");
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(t)) t += "+05:30"; /* the HRMS clock is India time */
  const d = new Date(t); return isNaN(d.getTime()) ? null : d.toISOString();
}
const ID = ["id", "employee_id", "emp_id", "employeeid", "uuid"];
const CODE = ["emp_code", "employee_code", "empcode", "code", "employee_no", "emp_no", "employee_number", "card_no", "staff_code"];
const REF = [...CODE, "enroll_id", "enrollid", "emp_id", "employee_id"];
const strip0 = (v: any) => String(v ?? "").trim().replace(/^0+/, "");

function mapEmployee(o: any) {
  const code = S(pick(o, CODE)); const id = S(pick(o, ID));
  const key = code || id; if (!key) return null;
  let name = S(pick(o, ["name", "full_name", "employee_name", "emp_name", "fullname"]));
  if (!name) name = [S(pick(o, ["first_name", "firstname"])), S(pick(o, ["last_name", "lastname"]))].filter(Boolean).join(" ") || null;
  const st = S(pick(o, ["active", "is_active", "status", "employment_status"]));
  const active = st === null ? true : !/^(0|false|inactive|left|resigned|terminated|absconded|exit|exited|deleted)$/i.test(st);
  return {
    emp_key: key, emp_code: code, name, department: S(pick(o, ["department", "dept", "department_name"])),
    designation: S(pick(o, ["designation", "title", "position", "job_title"])), mobile: S(pick(o, ["mobile", "phone", "mobile_no", "mobile_number", "contact", "contact_no"])),
    email: S(pick(o, ["email", "email_id", "official_email"])), dob: ymd(pick(o, ["dob", "date_of_birth", "birth_date", "birthday"])),
    doj: ymd(pick(o, ["doj", "date_of_joining", "joining_date", "join_date"])), active, raw: o, synced_at: new Date().toISOString(),
    _id: id,
  };
}
async function keyMap() {
  const m: Record<string, string> = {};
  const { data } = await sb.from("hr_employees").select("emp_key,emp_code,raw").limit(20000);
  for (const e of data || []) {
    m[e.emp_key] = e.emp_key; m[strip0(e.emp_key)] = e.emp_key;
    if (e.emp_code) { m[e.emp_code] = e.emp_key; m[strip0(e.emp_code)] = e.emp_key; }
    const en = S(pick(e.raw, ["enroll_id", "enrollid"])); if (en) { m[en] = e.emp_key; m[strip0(en)] = e.emp_key; }
    const i = S(pick(e.raw, ID)); if (i) m[i] = e.emp_key;
  }
  return m;
}
const resolveKey = (km: Record<string, string>, ref: string) => km[ref] || km[strip0(ref)] || ref;
function mapAttendance(o: any, km: Record<string, string>) {
  const ref = S(pick(o, REF)); if (!ref) return null;
  const date = ymd(pick(o, ["date", "att_date", "attendance_date", "day", "work_date"])); if (!date) return null;
  const h = pick(o, ["hours", "work_hours", "total_hours", "working_hours", "duration"]);
  return {
    emp_key: resolveKey(km, ref), att_date: date, status: S(pick(o, ["status", "attendance_status", "final_status", "day_status"])),
    in_time: S(pick(o, ["in_time", "first_in", "check_in", "in", "punch_in", "intime"])), out_time: S(pick(o, ["out_time", "last_out", "check_out", "out", "punch_out", "outtime"])),
    hours: h !== undefined && !isNaN(Number(h)) ? Number(h) : null, raw: o, synced_at: new Date().toISOString(),
  };
}
async function mapPunch(o: any, km: Record<string, string>) {
  const ref = S(pick(o, REF)); const at = ts(pick(o, ["punch_time", "punched_at", "timestamp", "datetime", "date_time", "punch_datetime", "time", "log_time"]));
  if (!ref || !at) return null;
  const emp_key = resolveKey(km, ref); const dir = S(pick(o, ["direction", "type", "punch_type", "in_out", "io", "state"]));
  const pid = S(pick(o, ["punch_id", "log_id"])) || S(pick(o, ["id"])) || (await sha256(emp_key + "|" + at + "|" + (dir || ""))).slice(0, 32);
  return { punch_id: pid, emp_key, punched_at: at, direction: dir, device: S(pick(o, ["device", "device_id", "machine", "location", "terminal", "reader"])), raw: o, synced_at: new Date().toISOString() };
}

/* ---------- sync ---------- */
async function upsertChunks(table: string, rows: any[], onConflict: string) {
  let n = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await sb.from(table).upsert(rows.slice(i, i + 500), { onConflict });
    if (error) throw new Error(table + ": " + error.message);
    n += Math.min(500, rows.length - i);
  }
  return n;
}
async function log(by: string, what: string, r: { ok: boolean; fetched?: number; upserted?: number; pages?: number; ms: number; error?: string }) {
  await sb.from("hr_sync_log").insert({ by, what, ok: r.ok, fetched: r.fetched ?? 0, upserted: r.upserted ?? 0, pages: r.pages ?? 0, ms: r.ms, error: r.error?.slice(0, 500) || null });
}
const windows = (from: string, to: string, n = 7) => { const out: [string, string][] = []; let a = from; while (a <= to) { const b = addDays(a, n - 1) > to ? to : addDays(a, n - 1); out.push([a, b]); a = addDays(b, 1); } return out; };
async function fetchRange(c: any, k: any, path: string, from: string, to: string, daily: boolean) {
  const rows: any[] = []; let pages = 0;
  const run = async (params: Record<string, string>) => { const r = await hrAll(c, k, path, params); rows.push(...r.rows); pages += r.pages; };
  if (!daily) { for (const [a, b] of windows(from, to)) await run({ from: a, to: b }); return { rows, pages }; }
  /* attendance/daily: try a from/to window first; if the HRMS wants one day at a time, go day by day */
  try { for (const [a, b] of windows(from, to)) await run({ from: a, to: b }); }
  catch (e) {
    if (!/answered 400/.test(String((e as Error).message))) throw e;
    rows.length = 0; pages = 0;
    for (let d = from; d <= to; d = addDays(d, 1)) await run({ date: d });
  }
  return { rows, pages };
}
async function syncOne(what: "employees" | "attendance" | "punches", c: any, k: any, days: number, by: string, endOffset = 0) {
  const t0 = Date.now();
  try {
    let fetched = 0, upserted = 0, pages = 0;
    if (what === "employees") {
      const r = await hrAll(c, k, c.emp_path); pages = r.pages; fetched = r.rows.length;
      const rows = r.rows.map(mapEmployee).filter(Boolean).map((x: any) => { delete x._id; return x; });
      upserted = await upsertChunks("hr_employees", rows, "emp_key");
    } else {
      const to = addDays(istDate(), -endOffset), from = addDays(to, -days);
      const km = await keyMap();
      const path = what === "attendance" ? c.att_path : c.punch_path;
      const r = await fetchRange(c, k, path, from, to, what === "attendance");
      pages = r.pages; fetched = r.rows.length;
      if (what === "attendance") {
        const rows = r.rows.map((o) => mapAttendance(o, km)).filter(Boolean) as any[];
        if (fetched && !rows.length) throw new Error(`${fetched} attendance rows came back but none could be read. Fields seen: ${Object.keys(r.rows[0] || {}).join(", ")}`);
        const seen = new Map<string, any>(); for (const x of rows) seen.set(x.emp_key + "|" + x.att_date, x);
        upserted = await upsertChunks("hr_attendance", [...seen.values()], "emp_key,att_date");
      } else {
        const rows = (await Promise.all(r.rows.map((o) => mapPunch(o, km)))).filter(Boolean) as any[];
        if (fetched && !rows.length) throw new Error(`${fetched} punches came back but none could be read. Fields seen: ${Object.keys(r.rows[0] || {}).join(", ")}`);
        const seen = new Map<string, any>(); for (const x of rows) seen.set(x.punch_id, x);
        upserted = await upsertChunks("hr_punches", [...seen.values()], "punch_id");
      }
    }
    await log(by, what, { ok: true, fetched, upserted, pages, ms: Date.now() - t0 });
    return { what, ok: true, fetched, upserted, pages };
  } catch (e) {
    const error = String((e as Error).message || e);
    await log(by, what, { ok: false, ms: Date.now() - t0, error });
    return { what, ok: false, error };
  }
}
async function syncAll(what: string, days: number, by: string, endOffset = 0) {
  const c = await cfg(); const k = await creds();
  const list = (what === "all" ? ["employees", "attendance", "punches"] : [what]) as ("employees" | "attendance" | "punches")[];
  const out = [];
  for (const w of list) out.push(await syncOne(w, c, k, days, by, endOffset));
  const allOk = out.every((x) => x.ok);
  await sb.from("hr_config").update({ last_sync_at: new Date().toISOString(), ...(allOk ? { last_ok_at: new Date().toISOString(), last_error: null } : { last_error: out.filter((x: any) => !x.ok).map((x: any) => x.what + ": " + x.error).join(" | ").slice(0, 500) }) }).eq("id", 1);
  return out;
}

/* ---------- who is asking ---------- */
async function who(token: string) {
  if (!token) return null;
  const { data: s } = await sb.from("deleg_sessions").select("doc_id,expires_at,revoked_at").eq("token_hash", await sha256(token)).maybeSingle();
  if (!s || s.revoked_at || new Date(s.expires_at) < new Date()) return null;
  const { data: d } = await sb.from("deleg_doers").select("doc_id,name,is_admin,visible_modules,is_deleted").eq("doc_id", s.doc_id).maybeSingle();
  if (!d || d.is_deleted) return null;
  const admin = d.is_admin === true;
  const reader = admin || JSON.stringify(d.visible_modules || "").includes("hrms");
  return reader ? { ...d, admin } : null;
}

/* ---------- "my attendance": any signed-in Rugs Zone user, own data only ---------- */
async function whoAny(token: string) {
  if (!token) return null;
  const { data: s } = await sb.from("deleg_sessions").select("doc_id,expires_at,revoked_at").eq("token_hash", await sha256(token)).maybeSingle();
  if (!s || s.revoked_at || new Date(s.expires_at) < new Date()) return null;
  const { data: d } = await sb.from("deleg_doers").select("doc_id,name,phone,emp_code,is_admin,is_deleted").eq("doc_id", s.doc_id).maybeSingle();
  return !d || d.is_deleted ? null : d;
}
const last10 = (v: any) => String(v || "").replace(/\D/g, "").slice(-10);
async function myEmp(d: any) {
  const sel = "emp_key,emp_code,name,department,designation,mobile,active";
  const { data: link } = await sb.from("hr_emp_link").select("emp_key").eq("doc_id", d.doc_id).maybeSingle();
  const { data: all } = await sb.from("hr_employees").select(sel).limit(5000);
  const emps = (all || []) as any[];
  if (link) { const e = emps.find((x) => x.emp_key === link.emp_key); if (e) return e; }
  if (d.emp_code && strip0(d.emp_code)) { const e = emps.find((x) => strip0(x.emp_code || x.emp_key) === strip0(d.emp_code)); if (e) return e; }
  if (last10(d.phone).length === 10) { const m = emps.filter((x) => last10(x.mobile) === last10(d.phone)); const e = m.find((x) => x.active) || m[0]; if (e) return e; }
  const nm = String(d.name || "").trim().toUpperCase();
  if (nm) { const m = emps.filter((x) => String(x.name || "").trim().toUpperCase() === nm); if (m.length === 1) return m[0]; }
  return null;
}
const hhmm = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600e3).toISOString().slice(11, 16);
async function mine(d: any, from: string, to: string) {
  const e = await myEmp(d);
  if (!e) return { linked: false };
  const { data: att } = await sb.from("hr_attendance").select("att_date,status,in_time,out_time,hours").eq("emp_key", e.emp_key).gte("att_date", from).lte("att_date", to);
  const { data: pun } = await sb.from("hr_punches").select("punched_at,direction").eq("emp_key", e.emp_key)
    .gte("punched_at", new Date(Date.parse(from + "T00:00:00Z") - 5.5 * 3600e3).toISOString()).lt("punched_at", new Date(Date.parse(addDays(to, 1) + "T00:00:00Z") - 5.5 * 3600e3).toISOString()).order("punched_at");
  const days: Record<string, any> = {};
  const day = (k: string) => (days[k] ||= { date: k, status: null, in: null, out: null, hours: null, punches: [] as string[] });
  for (const r of att || []) { const x = day(r.att_date); x.status = r.status; x.in = r.in_time; x.out = r.out_time; x.hours = r.hours; }
  for (const p of pun || []) { const k = new Date(new Date(p.punched_at).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10); day(k).punches.push(p.punched_at); }
  for (const x of Object.values(days) as any[]) {
    if (x.punches.length) {
      if (!x.in) x.in = hhmm(x.punches[0]);
      if (!x.out && x.punches.length > 1) x.out = hhmm(x.punches[x.punches.length - 1]);
      if (x.hours == null && x.punches.length > 1) x.hours = Math.round(((Date.parse(x.punches[x.punches.length - 1]) - Date.parse(x.punches[0])) / 3600e3) * 100) / 100;
      x.punches = x.punches.map(hhmm);
    }
  }
  const { data: cfgRow } = await sb.from("hr_config").select("last_ok_at").eq("id", 1).single();
  return { linked: true, employee: { name: e.name, emp_code: e.emp_code || e.emp_key, department: e.department, designation: e.designation }, from, to, days: Object.values(days).sort((a: any, b: any) => (a.date < b.date ? 1 : -1)), synced_at: cfgRow?.last_ok_at || null };
}
const clip = (v: any, d = 0): any => {
  if (typeof v === "string") return v.length > 80 ? v.slice(0, 80) + "…" : v;
  if (Array.isArray(v)) return v.slice(0, 2).map((x) => clip(x, d + 1));
  if (v && typeof v === "object") { if (d > 2) return "{…}"; const o: any = {}; for (const [a, b] of Object.entries(v).slice(0, 30)) o[a] = clip(b, d + 1); return o; }
  return v;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({})); const a = b.action;
    if (a === "hrTick") {
      const c = await cfg();
      if (!b.cron_key || b.cron_key !== c.cron_key) return fail("forbidden", 403);
      if (!c.enabled) return ok({ skipped: "off" });
      const k = await creds(); if (!k?.client_id || !k?.client_secret) return ok({ skipped: "no key" });
      if (c.last_sync_at && Date.now() - Date.parse(c.last_sync_at) < (c.interval_min || 30) * 60000 - 30000) return ok({ skipped: "not due" });
      return ok({ synced: await syncAll("all", 2, "cron") });
    }
    if (a === "hrMine") {
      const d = await whoAny(b.session_token); if (!d) return fail("Not allowed", 401);
      const re = /^\d{4}-\d{2}-\d{2}$/; const today = istDate();
      let from = re.test(b.from || "") ? b.from : today.slice(0, 8) + "01"; let to = re.test(b.to || "") ? b.to : today;
      if (to < from) to = from; if (Date.parse(to) - Date.parse(from) > 62 * 864e5) from = addDays(to, -62);
      return ok(await mine(d, from, to));
    }
    const me: any = await who(b.session_token); if (!me) return fail("Not allowed", 401);
    const adminOnly = () => { if (!me.admin) throw new Error("Only admins can do this."); };

    if (a === "hrState") {
      const c = await cfg(); const k = await creds();
      const cnt = async (t: string) => (await sb.from(t).select("*", { count: "exact", head: true })).count || 0;
      const { data: logs } = await sb.from("hr_sync_log").select("at,by,what,ok,fetched,upserted,pages,ms,error").order("id", { ascending: false }).limit(12);
      const { cron_key: _ck, ...safe } = c;
      return ok({
        config: safe, can_edit: me.admin, key: { set: !!(k?.client_id && k?.client_secret), client_id: k?.client_id ? k.client_id.slice(0, 8) + "…" + k.client_id.slice(-4) : null },
        counts: { employees: await cnt("hr_employees"), attendance: await cnt("hr_attendance"), punches: await cnt("hr_punches") }, logs: logs || [],
      });
    }
    if (a === "hrData") {
      const q = String(b.q || "").trim().toLowerCase(); const lim = Math.min(Number(b.limit) || 500, 1000);
      if (b.kind === "employees") {
        const { data } = await sb.from("hr_employees").select("emp_key,emp_code,name,department,designation,mobile,email,dob,doj,active").order("name").limit(5000);
        const rows = (data || []).filter((r: any) => !q || [r.name, r.emp_code, r.department, r.designation].some((x: any) => String(x || "").toLowerCase().includes(q)));
        return ok({ rows: rows.slice(0, lim), total: rows.length });
      }
      if (b.kind === "attendance") {
        const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || "") ? b.date : istDate();
        const { data } = await sb.from("hr_attendance").select("emp_key,att_date,status,in_time,out_time,hours").eq("att_date", date).limit(5000);
        const { data: emps } = await sb.from("hr_employees").select("emp_key,emp_code,name,department,active").limit(5000);
        const em: Record<string, any> = {}; for (const e of emps || []) em[e.emp_key] = e;
        const rows = (data || []).map((r: any) => ({ ...r, name: em[r.emp_key]?.name || null, emp_code: em[r.emp_key]?.emp_code || r.emp_key, department: em[r.emp_key]?.department || null }))
          .filter((r: any) => !q || [r.name, r.emp_code, r.department, r.status].some((x: any) => String(x || "").toLowerCase().includes(q)))
          .sort((x: any, y: any) => String(x.name || x.emp_code).localeCompare(String(y.name || y.emp_code)));
        const tally: Record<string, number> = {}; for (const r of rows) { const s = String(r.status || "—"); tally[s] = (tally[s] || 0) + 1; }
        return ok({ date, rows: rows.slice(0, lim), total: rows.length, tally });
      }
      if (b.kind === "punches") {
        const { data } = await sb.from("hr_punches").select("emp_key,punched_at,direction,device").order("punched_at", { ascending: false }).limit(600);
        const { data: emps } = await sb.from("hr_employees").select("emp_key,emp_code,name").limit(5000);
        const em: Record<string, any> = {}; for (const e of emps || []) em[e.emp_key] = e;
        const rows = (data || []).map((r: any) => ({ ...r, name: em[r.emp_key]?.name || null, emp_code: em[r.emp_key]?.emp_code || r.emp_key }))
          .filter((r: any) => !q || [r.name, r.emp_code].some((x: any) => String(x || "").toLowerCase().includes(q)));
        return ok({ rows: rows.slice(0, lim), total: rows.length });
      }
      return fail("Unknown kind");
    }

    /* everything below changes something: admins only */
    adminOnly();
    if (a === "hrSaveKey") {
      const id = String(b.client_id || "").trim(), sec = String(b.client_secret || "").trim();
      if (!id) return fail("Client-Id is empty.");
      const cur = await creds();
      if (!sec && !cur?.client_secret) return fail("Client-Secret is empty.");
      await sb.from("hr_secret").update({ client_id: id, ...(sec ? { client_secret: sec } : {}), updated_at: new Date().toISOString() }).eq("id", 1);
      return ok({});
    }
    if (a === "hrSaveConfig") {
      const p: any = { updated_at: new Date().toISOString() };
      if (b.base_url !== undefined) { const u = String(b.base_url).trim().replace(/\/+$/, ""); if (!/^https:\/\/[^\s]+$/.test(u)) return fail("The HRMS address must start with https://"); p.base_url = u; }
      if (b.company !== undefined) p.company = String(b.company).trim();
      for (const f of ["emp_path", "att_path", "punch_path"]) if (b[f] !== undefined) { const v = String(b[f]).trim(); if (!v.startsWith("/")) return fail("Paths must start with /"); p[f] = v; }
      if (b.interval_min !== undefined) { const n = Number(b.interval_min); if (![10, 15, 30, 60].includes(n)) return fail("Interval must be 10, 15, 30 or 60."); p.interval_min = n; }
      if (b.enabled !== undefined) p.enabled = b.enabled === true;
      await sb.from("hr_config").update(p).eq("id", 1);
      return ok({});
    }
    if (a === "hrProbe") {
      const c = await cfg(); const k = await creds();
      const path = String(b.path || "/companies").trim();
      const j = await hrGet(c, k, path, b.params && typeof b.params === "object" ? b.params : {});
      const rows = rowsOf(j);
      return ok({ path, top_level: Array.isArray(j) ? "array" : Object.keys(j || {}), count: rows.length, sample: clip(rows.slice(0, 2)), raw_sample: rows.length ? undefined : clip(j) });
    }
    if (a === "hrUnmatched") {
      const { data: doers } = await sb.from("deleg_doers").select("doc_id,name,phone,emp_code,is_deleted").limit(3000);
      const out: any[] = [];
      for (const d of (doers || []).filter((x: any) => !x.is_deleted)) if (!(await myEmp(d))) out.push({ doc_id: d.doc_id, name: d.name, phone: d.phone, emp_code: d.emp_code });
      return ok({ rows: out });
    }
    if (a === "hrLink") {
      const code = String(b.emp_code || "").trim(); if (!b.doc_id || !code) return fail("Give the person and the HRMS code.");
      const { data: all } = await sb.from("hr_employees").select("emp_key,emp_code,name").limit(5000);
      const e = (all || []).find((x: any) => strip0(x.emp_code || x.emp_key) === strip0(code));
      if (!e) return fail("No HRMS employee has that code.");
      await sb.from("hr_emp_link").upsert({ doc_id: String(b.doc_id), emp_key: e.emp_key, set_by: me.name || me.doc_id, updated_at: new Date().toISOString() });
      return ok({ name: e.name });
    }
    if (a === "hrSync") {
      const what = ["all", "employees", "attendance", "punches"].includes(b.what) ? b.what : "all";
      const days = Math.max(1, Math.min(Number(b.days) || 2, 14));
      const off = Math.max(0, Math.min(Number(b.end_offset) || 0, 120));
      return ok({ synced: await syncAll(what, days, me.name || me.doc_id, off) });
    }
    return fail("Unknown action");
  } catch (e) { return fail(String((e as Error).message || e), 500); }
});
