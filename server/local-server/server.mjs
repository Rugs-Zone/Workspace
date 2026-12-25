// Rugs Mail local API server: runs the original rugs-mail code (compiled) on Node + local PostgreSQL.
import fs from "node:fs";
import http from "node:http";
import crypto from "node:crypto";
import zlib from "node:zlib";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));

/* ---- 9 Dec 2026 (audit P0-3): update safety net. Runs first, before the rest of this file.
   An update first backs up ALL files (.bak), then swaps them and writes update-state.json.
   - power cut half-way through a swap  -> next start puts every .bak back
   - the new version restarts 3 times in 5 minutes without ever running 90 s -> every .bak goes back, that version is skipped ---- */
const STATE_FILE = path.join(here, "update-state.json");
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); } catch { return {}; } };
const writeState = (o) => { try { fs.writeFileSync(STATE_FILE, JSON.stringify(o)); return true; } catch { return false; } };   /* __speed10: says whether it was saved */
function rollBack(st, why) {
  console.log(new Date().toISOString(), "UPDATE ROLLBACK -", why, "- putting the old files back");
  /* __rb9: each file is read back and compared; 5 tries, a few seconds apart, then start anyway and say so - never retry for ever */
  const wait = Number(process.env.ROLLBACK_WAIT_MS ?? 3000);
  let left = (st.files || []).filter((f) => (st.had ? st.had.includes(f) : fs.existsSync(path.join(here, f + ".bak"))));
  for (let i = 0; i < 5 && left.length; i++) {
    if (i) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, wait);
    left = left.filter((f) => {
      try { const to = path.join(here, f), bak = path.join(here, f + ".bak"); fs.copyFileSync(bak, to); return !fs.readFileSync(to).equals(fs.readFileSync(bak)); }
      catch (e) { console.log("rollback could not restore", f, "-", e.message); return true; }
    });
  }
  try { fs.writeFileSync(path.join(here, "version.txt"), st.from || ""); } catch {}
  if (left.length) console.log("!!! WARNING - ROLLBACK NOT COMPLETE - these files are NOT the old ones:", left.join(", "), "- starting anyway. Copy each .bak file over its file by hand.");
  writeState({ phase: left.length ? "rollback-failed" : "rolledback", bad: st.to, failed: left, at: Date.now() });
  process.exit(0);
}
{
  const st = readState();
  if (st.phase === "swapping") rollBack(st, "an update was cut off half-way");
  else if (st.phase === "new") {
    st.starts = (st.starts || []).filter((t) => Date.now() - t < 300000); st.starts.push(Date.now());
    if (st.starts.length >= 3) rollBack(st, "version " + st.to + " restarted " + st.starts.length + " times without staying up");
    writeState(st);
    setTimeout(() => { const c = readState(); if (c.phase === "new") writeState({ phase: "ok", ver: c.to, at: Date.now() }); }, 90000);
  }
}

/* ---- 25 Nov 2026: the server remembers its own last log lines   __srvlog:start ----
   The Server page in Rugs Zone / Rugs Email shows them, so nobody has to sit at this PC to
   find out why something was refused. Only what already goes to the screen is kept, and a
   long hex string (a session token hash), a "Bearer ..." or a password/token field is blanked
   out before it is kept, so a secret can never reach that page. */
const BOOT_AT = Date.now();
const LOGBUF = [];
const HIDE = [/\b[0-9a-f]{32,}\b/gi, /Bearer\s+[A-Za-z0-9._-]+/gi, /"b64"\s*:\s*"[^"]*"/gi,
  /"(token|password|pass|newPassword|oldPassword|cron_key|push_key)"\s*:\s*"[^"]*"/gi];
const scrub = (t) => { let o = String(t); for (const r of HIDE) o = o.replace(r, "***"); return o; };
const cut = (t) => t.length > 600 ? t.slice(0, 600) + " ..." : t;
function logText(a) {
  return cut(scrub(a.map((x) => typeof x === "string" ? x : x instanceof Error ? x.message
    : (() => { try { return JSON.stringify(x); } catch { return String(x); } })()).join(" ")));
}
function keep(line) { LOGBUF.push(line); if (LOGBUF.length > 900) LOGBUF.splice(0, LOGBUF.length - 900); }
const RAW_LOG = console.log.bind(console), RAW_ERR = console.error.bind(console);
console.log = (...a) => { try { keep(logText(a)); } catch {} RAW_LOG(...a); };
console.error = (...a) => { try { keep("ERROR " + logText(a)); } catch {} RAW_ERR(...a); };
/* __srvlog:end */
/* __rb9: said again on every start, so it shows on the Server page */
if (readState().phase === "rollback-failed") console.error("!!! WARNING - the last update could not be fully rolled back. Files not restored:", (readState().failed || []).join(", "));


// .env (never committed / never pasted in chat)
try { for (const l of fs.readFileSync(path.join(here, ".env"), "utf8").split(/\r?\n/)) { const m = l.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !l.trim().startsWith("#")) process.env[m[1]] ??= m[2].replace(/^["']|["']$/g, ""); } } catch { console.error("No .env file found — copy .env.example to .env and fill it in."); process.exit(1); }
/* __wslink 15 Dec 2026: the Workspace link. The project address is not a secret, so it is filled in when .env has only the key
   (the old /health check looked at the key alone). A key saved under another common name is used too. */
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) { const k = process.env.SUPABASE_SERVICE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_SECRET_KEY; if (k) process.env.SUPABASE_SERVICE_ROLE_KEY = k; }
if (!process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) process.env.SUPABASE_URL = "https://asbgfjngxsabnnzgxugu.supabase.co";
console.log(new Date().toISOString(), "Workspace link:", process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? "url + key set" : "MISSING (" + (process.env.SUPABASE_URL ? "" : "url ") + (process.env.SUPABASE_SERVICE_ROLE_KEY ? "" : "key") + ")");
if (!process.env.RUGS_SA_JSON) { try { process.env.RUGS_SA_JSON = JSON.stringify(JSON.parse(fs.readFileSync(path.join(here, "sa.json"), "utf8"))); } catch { console.error("No Gmail key: put sa.json in this folder or set RUGS_SA_JSON in .env"); } }
if (!process.env.DATABASE_URL) { console.error("DATABASE_URL missing in .env"); process.exit(1); }

const H = {}; let loading = "";
globalThis.Deno = { env: { get: (k) => process.env[k] }, serve: (h) => { H[loading] = h; } };
const { pool } = await import("./sbshim.mjs");
for (const [name, file] of [["main", "rugs-mail.bundle.mjs"], ["list", "rugs-mail-list.bundle.mjs"], ["task", "rugs-mail-task.bundle.mjs"], ["switch", "rugs-mail-switch.bundle.mjs"], ["cal", "rugs-mail-cal.bundle.mjs"], ["push", "rugs-mail-push.bundle.mjs"]]) { loading = name; await import("./" + file); if (!H[name]) throw new Error(name + " did not register a handler"); }
const handler = H.main;
// which function does a request belong to? URL last segment first, else by action
const SLUG = { "rugs-mail": "main", "rugs-mail-list": "list", "rugs-mail-task": "task", "rugs-mail-switch": "switch", "rugs-mail-cal": "cal", "rugs-mail-push": "push" };
function pick(url, p) {
  const seg = url.split("?")[0].split("/").filter(Boolean).pop();
  if (SLUG[seg]) return SLUG[seg];
  const a = p && p.action;
  if (a === "events" || a === "invite" || a === "rsvp") return "cal";
  if (a === "watch" || (p && p.message && p.message.data)) return "push";
  if (a === "img" || a === "more") return "list";
  if (a === "report" || a === "reports" || a === "reportDone" || a === "reportShot" || a === "imSend" || a === "imList" || a === "imRead") return "list";   /* 4 Dec 2026: Report a problem lives in the list bundle */
  if (a === "taskDoers" || a === "taskCreate") return "task";
  if (a === "oldMailGet" || a === "oldMailSet" || (!a && p && p.id && p.token)) return "switch";
  if (!a && p && p.token) return "list";
  return "main";
}

/* 23 Nov 2026: admin changes are written to the log even when they work, so "who changed what,
   and when" can be answered afterwards. Rare actions only - ordinary mail traffic is not logged. */
const ADMIN_ACTIONS = new Set(["saveOrg", "setPassword", "setPasswords", "deleteUser", "oldMailSet", "emailGoLive"]);
const PORT = Number(process.env.PORT || 8787);
/* 4 Dec 2026: CORS is no longer "*". Only the Rugs Email pages (rugserp.com and its sub-domains) and local test pages may call this server from a browser; every other website gets no CORS header, so its script cannot read an answer. */
const ORIGIN_OK = (o) => /^https:\/\/([a-z0-9-]+\.)?rugserp\.com$/i.test(o) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(o);
function guardCors(rq, rs) {
  const o = String(rq.headers.origin || ""), wh = rs.writeHead.bind(rs);
  rs.writeHead = function (code, a, b) {
    try {
      const h = (a && typeof a === "object" && !Array.isArray(a)) ? a : (b && typeof b === "object" && !Array.isArray(b)) ? b : null;
      if (h) { for (const k of Object.keys(h)) if (k.toLowerCase() === "access-control-allow-origin") { if (o && ORIGIN_OK(o)) h[k] = o; else delete h[k]; } }
    } catch {}
    return wh(code, a, b);
  };
}
let inFlight = 0; const IN_FLIGHT_MAX = 200 * 1048576;   // audit P0-8: memory held by uploads being read, all callers together
/* __drain10:start - 23 Dec 2026, bug 10: a planned restart lets running work finish first */
let WORKING = 0, STOPPING = false;
async function working(fn) { WORKING++; try { return await fn(); } finally { WORKING--; } }
async function restartWhenIdle(why, maxMs = 90000, exit = (c) => process.exit(c), step = 500) {
  if (STOPPING) return;
  STOPPING = true;
  log("restart asked:", why, "- jobs still running:", WORKING);
  const end = Date.now() + maxMs;
  while (WORKING > 0 && Date.now() < end) await new Promise((r) => setTimeout(r, step));
  const note = new Date().toISOString() + " " + why + (WORKING > 0 ? " (gave up waiting for " + WORKING + " job(s))" : "");
  try { fs.writeFileSync(path.join(here, "restart-reason.txt"), note); } catch {}
  log("restarting:", note);
  exit(0);
}
try { console.log("last planned restart:", fs.readFileSync(path.join(here, "restart-reason.txt"), "utf8")); } catch {}
/* __drain10:end */
const onRequest = async (rq, rs) => {
  guardCors(rq, rs);
  if (rq.method === "GET" && rq.url.startsWith("/health")) {
    /* 9 Dec 2026 (audit P2-12): without HEALTH_KEY (set in .env) a caller only learns that the server is up */
    const hk = process.env.HEALTH_KEY, given = new URL(rq.url, "http://x").searchParams.get("key");
    if (!hk || given !== hk) { rs.writeHead(200, { "content-type": "application/json" }); return rs.end(JSON.stringify({ server: "ok", version: ver() })); }
    const out = { server: "ok", version: ver(), functions: Object.keys(H), timers: process.env.DISABLE_TIMERS === "1" ? "off" : "ON", workspace_link: process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_URL ? "configured" : "not set (only needed for Create task)" };
    try { const r = await pool.query("select (select count(*) from rm_messages) m, (select count(*) from rm_threads) t, (select count(*) from rm_users) u, (select count(*) from rm_mailboxes) b, (select count(*) from pg_proc where proname = 'rm_list') rm_list_fn"); out.db = r.rows[0]; } catch (e) { out.db = "ERROR: " + e.message; }
    try { const j = JSON.parse(process.env.RUGS_SA_JSON || "{}"); out.gmail_key = j.client_email ? "loaded (" + j.client_email + ")" : "MISSING"; } catch { out.gmail_key = "INVALID JSON"; }
    rs.writeHead(200, { "content-type": "application/json" }); return rs.end(JSON.stringify(out, null, 1));
  }
  let pj = {};
  try {
    const MAX_BODY = 60 * 1048576; let got = 0; const chunks = [];   /* 8 Dec 2026: no unlimited uploads */
    /* 9 Dec 2026 (audit P0-8): a declared size over the cap is refused before reading; all uploads together may hold at most
       IN_FLIGHT_MAX in memory (several big uploads at once get "busy, try again"); a sender that trickles bytes is cut after 2 min. */
    const tooBig = (code, msg) => { rs.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": rq.headers.origin || "*" }); rs.end(JSON.stringify({ error: msg })); rq.destroy(); };
    const declared = Number(rq.headers["content-length"] || 0);
    if (declared > MAX_BODY) return tooBig(413, "Too big to send");
    rq.setTimeout(120000, () => rq.destroy());
    let counted = 0; const give = () => { inFlight -= counted; counted = 0; };
    try {
      for await (const c of rq) {
        got += c.length; inFlight += c.length; counted += c.length;
        if (got > MAX_BODY) { give(); return tooBig(413, "Too big to send"); }
        if (inFlight > IN_FLIGHT_MAX && got > 1048576) { give(); return tooBig(503, "Server busy, try again in a minute"); }
        chunks.push(c);
      }
    } finally { give(); }
    const body = Buffer.concat(chunks);
    const req = new Request("http://localhost" + rq.url, { method: rq.method, headers: rq.headers, body: ["GET", "HEAD"].includes(rq.method) ? undefined : body });
    try { pj = JSON.parse(body.toString("utf8") || "{}"); } catch {}
    /* __otp14 14 Dec 2026: daily WhatsApp sign-in code. otp* actions answer here; every other call with a token
       must carry today's code (the day changes at 9 PM IST). Locked = 423, never 401, so nobody is signed out. */
    if (OTP_ACTIONS.has(pj.action)) {
      const r2 = await otpAction(pj, rq);
      if (r2.status >= 400) log("REFUSED", pj.action, "->", r2.status, String(r2.body.error || ""));
      rs.writeHead(r2.status, { ...SRV_CORS, "content-type": "application/json" }); return rs.end(JSON.stringify(r2.body));
    }
    if (typeof pj.token === "string" && pj.token && pj.action !== "logout" && pj.action !== "login") {
      const g = await otpGate(pj.token);
      if (g) { log("LOCKED", pj.action || rq.url, "-> 423 today's WhatsApp code needed"); rs.writeHead(423, { ...SRV_CORS, "content-type": "application/json" }); return rs.end(JSON.stringify({ otp: true, last4: g.last4, error: "Enter today's sign-in code from WhatsApp" })); }
    }
    /* __pendcount 8 Dec 2026: per-person count of today's (before 4 pm IST) mails not marked done, Team Alpha + Team Pulse.
       Only the Rugs Zone function mail-pending-task may ask: the one-time token is checked back with it. */
    /* __contactsexport 15 Dec 2026: rm-contacts-in asks "did you send this batch?" - yes only for the nonce of the batch in flight */
    if (pj.action === "ctNonce") {
      const yes = !!(CT_NONCE && typeof pj.nonce === "string" && pj.nonce === CT_NONCE.n && Date.now() < CT_NONCE.until);
      rs.writeHead(yes ? 200 : 403, { "content-type": "application/json" }); return rs.end(JSON.stringify({ ok: yes }));
    }
    if (pj.action === "pendingCounts") {
      const hh = { "content-type": "application/json" };
      const v = await fetch("https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/mail-pending-task", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "verify", token: String(pj.pull || "") }) }).then((x) => x.json()).catch(() => ({}));
      if (v.ok !== true) { log("REFUSED pendingCounts"); rs.writeHead(403, hh); return rs.end('{"error":"not allowed"}'); }
      const r = await pool.query(`
        with t as (
          select dep.id dept_id, dep.mailbox, th.owner_id
          from public.rm_threads th
          join public.rm_departments dep on lower(dep.mailbox)=lower(th.mailbox) and (lower(dep.mailbox) like 'teamalpha@%' or lower(dep.mailbox) like 'teampulse@%')
          where coalesce(th.folder,'inbox')='inbox' and coalesce(th.status,'new')<>'done'
            and exists (select 1 from public.rm_messages m where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id and m.direction='in'
              and m.sent_at >= (date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')
              and m.sent_at <  ((date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '16 hours') at time zone 'Asia/Kolkata')))
        select split_part(lower(t.mailbox),'@',1) team, u.login, u.name, (t.owner_id is null or u.id is null) ownerless, count(*)::int n
        from t
        left join lateral (select v.id, v.login, v.name from public.rm_users v
          where v.active and (v.id = t.owner_id or (t.owner_id is null and v.dept_id = t.dept_id and v.role='Manager' and lower(v.login) not like 'neha@%'))
          order by v.name limit 1) u on true
        group by 1,2,3,4 order by 1,3`);
      log("pendingCounts served:", r.rows.length, "rows");
      rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, rows: r.rows }));
    }
    /* 9 Dec 2026 (rule R51): read / unread is kept PER PERSON. A manager opening a mail does not make it read
       for the team member, and the other way round. myReads gives the signed-in person their own marks,
       myRead saves them. A Switch ID session can look but never changes the person's marks. */
    if (pj.action === "myReads" || pj.action === "myRead") {
      const hh = { ...SRV_CORS, "content-type": "application/json" };
      const me = await sessionUser(pj.token);
      if (!me) { rs.writeHead(401, hh); return rs.end(JSON.stringify({ error: "Please sign in again" })); }
      await readsTable();
      if (pj.action === "myRead") {
        if (me.switched_by) { rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, skipped: "switch id" })); }
        const items = (Array.isArray(pj.items) ? pj.items : []).slice(0, 500).filter((x) => x && x.mailbox && x.tid);
        /* __speed3 (25 Dec 2026): one statement for the whole chunk instead of one call per mark; last mark per mail wins */
        const uniq = new Map();
        for (const x of items) uniq.set(String(x.mailbox).toLowerCase() + "|" + String(x.tid), x);
        const arr = [...uniq.values()];
        if (arr.length) await pool.query(`insert into public.rm_reads (user_id, mailbox, tid, at, u)
          select $1, lower(m), t, now(), u from unnest($2::text[], $3::text[], $4::boolean[]) as q(m, t, u)
          on conflict (user_id, mailbox, tid) do update set at = now(), u = excluded.u`,
          [me.id, arr.map((x) => String(x.mailbox)), arr.map((x) => String(x.tid)), arr.map((x) => !!x.unread)]);
        rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, saved: items.length }));
      }
      await pool.query(`insert into public.rm_reads (user_id, mailbox, tid, at, u) values ($1, '*', '*', now(), false) on conflict do nothing`, [me.id]);
      const since = Number(pj.since) || 0;
      const wm13 = Date.now() - 3000;   /* __speed13: taken before the query, with overlap */
      const r = await pool.query(`select mailbox, tid, (extract(epoch from at) * 1000)::bigint at, u from public.rm_reads where user_id = $1 and (tid = '*' or at > to_timestamp($2 / 1000.0))`, [me.id, since]);
      rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, now: wm13, rows: r.rows.map((x) => ({ m: x.mailbox, t: x.tid, at: Number(x.at), u: x.u })) }));
    }
    /* 10 Dec 2026: PC health. Every app sends one small report per 15 minutes (speed, errors, memory, PC specs - no mail text).
       pcHealth saves it, pcHealthList gives the admin the newest report per person and PC plus 7-day numbers. Kept 14 days. */
    if (pj.action === "pcHealth" || pj.action === "pcHealthList") {
      const hh = { ...SRV_CORS, "content-type": "application/json" };
      await healthTable();
      if (pj.action === "pcHealthList") {
        const me = await adminOf(pj.token);
        if (!me) { rs.writeHead(403, hh); return rs.end(JSON.stringify({ error: "Only the Rugs Email admin can see PC health" })); }
        const r = await pool.query(`select distinct on (h.user_id, h.pc) h.user_id, h.pc, h.at, h.data, u.name from public.rm_pc_health h
            left join public.rm_users u on u.id::text = h.user_id where h.at > now() - interval '14 days' order by h.user_id, h.pc, h.at desc`);
        const w = await pool.query(`select user_id, pc, count(*)::int n,
            coalesce(round(avg(nullif(case when data->>'p95' ~ '^[0-9]{1,7}$' then (data->>'p95')::int end, 0))), 0)::int p95,
            coalesce(sum(case when data->>'slowN' ~ '^[0-9]{1,5}$' then (data->>'slowN')::int end), 0)::int slow,
            coalesce(sum(case when data->>'errN' ~ '^[0-9]{1,5}$' then (data->>'errN')::int end), 0)::int errs
            from public.rm_pc_health where at > now() - interval '7 days' group by 1, 2`);
        rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, rows: r.rows, week: w.rows }));
      }
      const me = await sessionUser(pj.token);
      if (!me) { rs.writeHead(401, hh); return rs.end(JSON.stringify({ error: "Please sign in again" })); }
      if (me.switched_by) { rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, skipped: "switch id" })); }
      const pc = String(pj.pc || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40) || "pc";
      const data = pj.data && typeof pj.data === "object" && !Array.isArray(pj.data) ? pj.data : {};
      const txt = JSON.stringify(data);
      if (txt.length > 6000) { rs.writeHead(413, hh); return rs.end(JSON.stringify({ error: "report too big" })); }
      await pool.query("insert into public.rm_pc_health (user_id, pc, at, data) values ($1, $2, now(), $3::jsonb)", [String(me.id), pc, txt]);
      rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true }));
    }
    /* __selffix: Admin "Fix it yourself" buttons, and the small question every open app asks */
    if (pj.action === "adminFix" || pj.action === "pageFlags") {
      const r2 = await (pj.action === "adminFix" ? adminFix(pj) : pageFlags(pj));
      if (r2.status >= 400 && pj.action === "adminFix") log("REFUSED adminFix ->", r2.status, String(r2.body.error || ""));
      rs.writeHead(r2.status, { ...SRV_CORS, "content-type": "application/json" }); return rs.end(JSON.stringify(r2.body));
    }
    if (pj.action === "serverStatus") {
      const r2 = await serverStatus(pj);
      if (r2.status >= 400) log("REFUSED serverStatus ->", r2.status, String(r2.body.error || ""));
      {
        const body = Buffer.from(JSON.stringify(r2.body));
        const hh = { ...SRV_CORS, "content-type": "application/json" };
        const gz = await gzipFor(rq, hh, body);
        if (gz) { hh["content-encoding"] = "gzip"; hh["vary"] = "Accept-Encoding"; hh["Content-Length"] = String(gz.length); }
        rs.writeHead(r2.status, hh);
        return rs.end(gz || body);
      }
    }
    /* 30 Nov 2026: the "Activate now" switch. It used to call the cloud function rz-activate, which looks the
       session up in the OLD cloud database - so even the real admin got "only the admin can do this". Now it is
       answered here, against the office database, with the same admin check as the Server page. */
    if (pj.action === "emailActivate") {
      const me = await adminOf(pj.token);
      const hh = { ...SRV_CORS, "content-type": "application/json" };
      if (!me) { log("REFUSED emailActivate -> 403 not an admin session"); rs.writeHead(403, hh); return rs.end(JSON.stringify({ ok: false, error: "Only the Rugs Email admin can do this" })); }
      const all = !pj.dept_id || pj.dept_id === "all";
      if (all) await pool.query("update public.rm_departments set track_from = $1", [pj.on ? new Date().toISOString() : null]);
      else await pool.query("update public.rm_departments set track_from = $1 where id = $2", [pj.on ? new Date().toISOString() : null, String(pj.dept_id)]);
      log("admin: emailActivate", all ? "all" : pj.dept_id, pj.on ? "ON" : "OFF", "by", me.name);
      const d = (await pool.query("select id, name, track_from from public.rm_departments order by created_at")).rows;
      rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, data: { email: d, by: me.name } }));
    }
    /* 9 Dec 2026 (audit P1-1): the same mail is sent only once. The app gives every mail its own clientId and
       keeps it on Try again and in the desktop Outbox; a repeat of a mail that already went gets the first answer back. */
    /* __idle11 14 Dec 2026 (audit R11): a sign-in unused for IDLE_DAYS (7) ends by itself. */
    if (typeof pj.token === "string" && pj.token && await idleOut(pj.token)) {
      log("REFUSED", pj.action || rq.url, "-> 401 signed out after", IDLE_DAYS, "days without use");
      rs.writeHead(401, { ...SRV_CORS, "content-type": "application/json" });
      return rs.end(JSON.stringify({ error: "You were signed out because this sign-in was not used for " + IDLE_DAYS + " days. Please sign in again." }));
    }
    let sendKey = null, res = null;
    /* __sec13 13 Dec 2026 (audit S7): wrong passwords are counted per ID AND per network address. The bundle locks
       "ID from THIS address" (login|ip), so somebody outside can no longer lock a manager out on purpose; one address
       that keeps guessing (40 wrong in 15 min, any IDs) is refused for a while. The address is set here, never by the caller. */
    let loginIp = "";
    if (pj.action === "login") {
      loginIp = clientIp(rq);
      if (ipBlocked(loginIp)) { log("REFUSED login -> 429 too many wrong passwords from one address"); rs.writeHead(429, { ...SRV_CORS, "content-type": "application/json" }); return rs.end(JSON.stringify({ error: "Too many wrong passwords from this network. Wait 15 minutes, or ask the admin." })); }
      pj.__ip = loginIp;
    } else delete pj.__ip;
    if (pj.action === "send" && typeof pj.clientId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(pj.clientId)) {
      try {
        const ins = await pool.query("insert into public.rm_send_ids (client_id, mailbox) values ($1, $2) on conflict do nothing returning client_id", [pj.clientId, String(pj.mailbox || "")]);
        if (ins.rowCount) sendKey = pj.clientId;
        else {
          const r = (await pool.query("select result, at from public.rm_send_ids where client_id = $1", [pj.clientId])).rows[0];
          if (r && r.result) { log("send: repeat of a mail that already went - not sent again", String(pj.mailbox || "")); res = new Response(JSON.stringify(r.result), { status: 200, headers: { "content-type": "application/json" } }); }
          else {
            const fresh = r && Date.now() - new Date(r.at).getTime() < 120000;
            if (!fresh) await pool.query("delete from public.rm_send_ids where client_id = $1", [pj.clientId]);
            res = new Response(JSON.stringify({ error: fresh ? "This mail is still being sent - wait a moment, then look in Sent" : "This mail may already have gone - look in Sent first; if it is not there, press Try again" }), { status: 409, headers: { "content-type": "application/json" } });
          }
        }
      } catch (e) { log("send-once check skipped:", e.message); }
    }
    /* __deskslim 15 Dec 2026: desktop app 1.8.6 filled 70 GB on C: by saving every attachment of a year, once per mail.
       No new app version this month, so the page and this server stop it: (1) for the desktop app the mail list carries
       attachments as "att" (the app's offline store only pre-downloads what it finds under "attachments"; the page maps it
       back), (2) "logout" with keep:true is the page asking the desktop app to clear its PC copy - the session is NOT ended,
       (3) "deskSlimOk" tells the page this server understands both, so an older server can never sign anybody out. */
    if (!res && pj.action === "deskSlimOk") res = new Response(JSON.stringify({ ok: true, v: 1 }), { status: 200, headers: { "content-type": "application/json" } });
    if (!res && pj.action === "logout" && pj.keep === true) { log("desktop: PC copy cleared by the page (session kept)"); res = new Response(JSON.stringify({ ok: true, kept: true }), { status: 200, headers: { "content-type": "application/json" } }); }
    /* __attgone 16 Dec 2026: Admin log was a wall of "REFUSED attachment -> 404 Gmail 404" every 2-5 s - the same files of mails
       that no longer exist in Gmail, asked again and again (desktop pre-saving, previews). A file Gmail says is gone stays gone,
       so the answer is remembered for 6 hours: no new Gmail call, no new log line. Only 404 of "attachment"; nothing else changes. */
    let goneKey = "";
    if (!res && pj.action === "attachment") {
      goneKey = JSON.stringify(Object.keys(pj).filter(k => k !== "token" && k !== "__ip" && k !== "attKey").sort().map(k => [k, pj[k]]));
      const g = ATT_GONE.get(goneKey);
      if (g && Date.now() - g.at < 6 * 3600000) { g.n++; res = new Response(g.body, { status: 404, headers: { "content-type": "application/json" } }); goneKey = ""; }
    }
    if (!res) res = await H[pick(rq.url, pj)](pj.action === "login" ? new Request("http://localhost" + rq.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(pj) }) : req);
    if (loginIp && (res.status === 401 || res.status === 429)) ipFail(loginIp);
    let out = Buffer.from(await res.arrayBuffer()), slim = false;
    if (pj.attKey === "att" && (pj.action === "list" || pj.action === "more") && res.status < 400) {
      try { const j = JSON.parse(out.toString("utf8")); if (j && Array.isArray(j.messages)) { for (const m of j.messages) if (m && "attachments" in m) { m.att = m.attachments; delete m.attachments; } out = Buffer.from(JSON.stringify(j)); slim = true; } } catch (e) { log("deskslim:", e.message); }
    }
    if (sendKey) {
      try { if (res.status < 400) { let j = null; try { j = JSON.parse(out.toString("utf8")); } catch {} if (j && !j.error) await pool.query("update public.rm_send_ids set result = $2 where client_id = $1", [sendKey, j]); else await pool.query("delete from public.rm_send_ids where client_id = $1", [sendKey]); }
            else await pool.query("delete from public.rm_send_ids where client_id = $1", [sendKey]); } catch (e) { log("send-once save:", e.message); }
    }
    /* 23 Nov 2026: a refused request used to leave NOTHING in server-log.txt, which is why
       "the user was not created" could not be looked up afterwards. Only the action name, the
       status and the server's own message are written - never the body, so no password or
       token is ever logged. Admin changes are logged when they succeed too, because they are
       rare and it must be possible to see afterwards what was done and when. */
    if (goneKey && res.status === 404) { if (ATT_GONE.size >= 5000) ATT_GONE.delete(ATT_GONE.keys().next().value); ATT_GONE.set(goneKey, { at: Date.now(), n: 0, body: out }); }
    if (res.status >= 400 && !(pj.action === "attachment" && res.status === 404 && !goneKey)) log("REFUSED", pj.action || rq.url, "->", res.status, out.toString("utf8").slice(0, 300));
    else if (ADMIN_ACTIONS.has(pj.action)) log("admin:", pj.action, "ok");
    {
      const hh = { ...Object.fromEntries(res.headers), "access-control-allow-private-network": "true" };   // Chrome: public page -> localhost
      if (slim) { delete hh["content-length"]; delete hh["Content-Length"]; }
      const gz = await gzipFor(rq, hh, out);
      if (gz) { hh["content-encoding"] = "gzip"; hh["vary"] = "Accept-Encoding"; delete hh["content-length"]; hh["Content-Length"] = String(gz.length); }
      rs.writeHead(res.status, hh);
      rs.end(gz || out);
    }
  } catch (e) { const id = crypto.randomBytes(3).toString("hex"); log("CRASHED [" + id + "]", pj.action || rq.url, "->", String(e.message || e)); rs.writeHead(500, { "content-type": "application/json" }); rs.end(JSON.stringify({ error: "The mail server had a problem (ref " + id + "). Try again; if it keeps happening, tell the admin this ref." })); }   /* 9 Dec 2026 (audit P2-13): no database details to callers */
};
http.createServer((rq, rs) => {
  if (STOPPING && !rq.url.startsWith("/health")) {
    guardCors(rq, rs);
    rs.writeHead(503, { ...SRV_CORS, "content-type": "application/json" });
    return rs.end(JSON.stringify({ error: "The mail server is restarting - try again in a minute" }));
  }
  return working(() => onRequest(rq, rs));
}).listen(PORT, process.env.LISTEN_HOST || undefined, () => console.log(new Date().toISOString(), "rugs-mail local API on port", PORT, process.env.LISTEN_HOST ? "(only " + process.env.LISTEN_HOST + ")" : "(all network cards)"));   /* 9 Dec 2026 (audit P2-14): LISTEN_HOST=127.0.0.1 in .env when a tunnel or proxy on this PC fronts the server */

/* ---- timers that replace the pg_cron jobs ---- */
const log = (...a) => console.log(new Date().toISOString(), ...a);
/* 14 Dec 2026 (scorecard): one forgotten promise in an old job or timer must not stop mail for everyone.
   A promise error is logged and the server carries on. A real crash is logged with its stack first, then the
   server stops so run-service.bat starts it fresh (and 3 crashes in 5 min still roll a bad update back). */
let __rejN = 0;
process.on("unhandledRejection", (e) => { if (++__rejN <= 200) log("unhandled promise error (server keeps running):", String((e && e.stack) || e).slice(0, 600)); });
process.on("uncaughtException", (e) => { try { log("CRASH:", String((e && e.stack) || e).slice(0, 1200)); } finally { process.exit(1); } });
let busy = false;
async function cronCall(action) {
  if (STOPPING) return;
  return working(() => cronRun1(action));
}
async function cronRun1(action) {
  const k = (await pool.query("select value#>>'{}' as v from public.rm_settings where key='cron_key'")).rows[0]?.v;
  if (!k) return log("cron_key missing in rm_settings");
  const res = await handler(new Request("http://localhost/", { method: "POST", body: JSON.stringify({ action, cron_key: k }) }));
  if (res.status !== 200) log(action, "->", res.status, (await res.text()).slice(0, 200));
}
const sql = (name, text) => async () => { try { await pool.query(text); } catch (e) { log(name, "failed:", e.message); } };
const every = (ms, fn) => setInterval(() => fn().catch((e) => log("timer error", e.message)), ms);
if (process.env.DISABLE_TIMERS === "1") log("timers DISABLED (test mode)");
else {
  every(30000, async () => { if (busy) return; busy = true; try { await cronCall("cron"); } finally { busy = false; } });   // rugs-mail-1min (every 30 s)
  /* __gapcheck 12 Dec 2026: every 5 min compare each mailbox with Gmail (last 24 h) and fetch any mail the sync missed.
     Result in rm_settings 'gap_check' -> Admin -> Server -> "Missing-mail check". GAPCHECK_OFF=1 in .env switches it off. */
  if (process.env.GAPCHECK_OFF !== "1") {
    let gapBusy = false;
    const gapRun = async () => { if (gapBusy) return; gapBusy = true; try { await cronCall("gapCheck"); } finally { gapBusy = false; } };
    setTimeout(() => gapRun().catch((e) => log("gap check error", e.message)), 180000);
    every(300000, gapRun);
  }
  every(60000, sql("rm-alias-assign", "select public.rm_alias_assign(); select public.rm_domain_assign(); select public.rm_name_assign(2,false); select public.rm_trail_assign(2,false); select public.rm_buddy_assign();"));
  /* 5 Dec 2026: Sahil wrote "Dear Jatin" with Shubham only on Cc; the alias rule saw Shubham's address in To/Cc and handed him the mail
     before the name rule could read the greeting. The greeting wins: a mail still owned by an ALIAS-RULE auto-assign (nobody
     took/assigned/replied) moves to the one team member the greeting names. A person's own choice is never touched (R29). */
  every(60000, sql("rm-name-over-alias", `do $$ declare r record; begin
    for r in
      select th.mailbox, th.gmail_thread_id, th.owner_id old_id, u.id new_id, u.name new_name, g.nm
      from public.rm_threads th
      join public.rm_departments dep on lower(dep.mailbox)=lower(th.mailbox) and dep.track_from is not null
      cross join lateral (select public.rm_greet_name(m.body_text) nm from public.rm_messages m
        where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id and lower(coalesce(m.from_email,''))<>lower(th.mailbox) and m.sent_by is null
        order by m.sent_at desc limit 1) g
      join lateral (select v.id, v.name from public.rm_users v where v.dept_id=dep.id and v.active and v.role<>'Admin'
        and public.rm_name_key(split_part(trim(v.name),' ',1)) = public.rm_name_key(g.nm)
        and lower(split_part(trim(v.name),' ',1)) not in ('team','creation','orderupdate')
        and (select count(*) from public.rm_users w where w.dept_id=dep.id and w.active and public.rm_name_key(split_part(trim(w.name),' ',1)) = public.rm_name_key(g.nm)) = 1) u on true
      where th.owner_id is not null and th.owner_id <> u.id and coalesce(th.folder,'inbox')='inbox' and coalesce(th.status,'')<>'done'
        and th.last_msg_at >= now() - interval '2 days' and g.nm is not null
        and (select a.text from public.rm_activity a where a.mailbox=th.mailbox and a.gmail_thread_id=th.gmail_thread_id and a.kind='assign' order by a.at desc limit 1) like 'Auto-assigned to %(alias rule)'
        and not exists (select 1 from public.rm_activity a where a.mailbox=th.mailbox and a.gmail_thread_id=th.gmail_thread_id and a.user_id is not null and a.kind in ('assign','take','transfer'))
        and not exists (select 1 from public.rm_messages m where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id and m.direction='out' and m.sent_by=th.owner_id)
    loop
      update public.rm_threads set owner_id=r.new_id, status='open', for_owner=null, updated_at=now()
       where mailbox=r.mailbox and gmail_thread_id=r.gmail_thread_id and owner_id=r.old_id;
      if found then insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text)
        values (r.mailbox, r.gmail_thread_id, null, 'assign', 'Auto-assigned to ' || r.new_name || ' — the mail says "Hi ' || initcap(r.nm) || '" (name rule, replaces the alias rule)'); end if;
    end loop; end $$;`));
  /* __ashokgreet 9 Dec 2026 (R55): Ashok has left Team Pulse. A mail that greets him ("Dear Ashok", "Hi Ashok") goes to Jatin Munjal -
     when nobody owns it yet, or when only an automatic rule gave it to somebody else (nobody took, assigned or replied). R29 kept. */
  every(60000, sql("rm-ashok-greet", `do $$ declare r record; begin
    for r in
      select th.mailbox, th.gmail_thread_id, th.owner_id old_id, j.id new_id, j.name new_name
      from public.rm_threads th
      join public.rm_departments tp on lower(tp.mailbox)=lower(th.mailbox) and lower(tp.mailbox) like 'teampulse@%'
      join public.rm_users j on j.dept_id=tp.id and j.active and lower(j.login) in ('jatinmunjal@rugscreation.com','jatinmunjyal@rugscreation.com')
      cross join lateral (select public.rm_greet_name(m.body_text) nm from public.rm_messages m
        where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id and m.direction='in'
        order by m.sent_at desc limit 1) g
      where lower(coalesce(g.nm,''))='ashok' and th.owner_id is distinct from j.id
        and coalesce(th.folder,'inbox')='inbox' and coalesce(th.status,'')<>'done' and th.last_msg_at >= now() - interval '2 days'
        and (th.owner_id is null or (
             not exists (select 1 from public.rm_activity a where a.mailbox=th.mailbox and a.gmail_thread_id=th.gmail_thread_id and a.user_id is not null and a.kind in ('assign','take','transfer'))
         and not exists (select 1 from public.rm_messages m where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id and m.direction='out' and m.sent_by=th.owner_id)))
    loop
      update public.rm_threads set owner_id=r.new_id, status=case when coalesce(status,'new')='new' then 'open' else status end, for_owner=null, updated_at=now()
       where mailbox=r.mailbox and gmail_thread_id=r.gmail_thread_id and owner_id is not distinct from r.old_id;
      if found then insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text)
        values (r.mailbox, r.gmail_thread_id, null, 'assign', 'Auto-assigned to ' || r.new_name || ' \u2014 the mail says "Dear Ashok"; Ashok has left, Jatin has his mail'); end if;
    end loop; end $$;`));
  /* __pulseroute 7 Dec 2026: TEAM PULSE ROUTING. (1) the buyer list: mail from those buyers that nobody owns goes to Jatin (TBM, HHG, LGH, SUKI, BLM, NSU, MILES, FANCY, ITS)
     or Ashish (JJF, FRA, BASIC LABEL, OSCAR, LP, EUROG, LTA, FLI, C&D). A buyer is recognised by its name inside the sender address or the subject.
     (2) everything owned by Ashok that is not done moves to Jatin Munjal, so mail that is given to Ashok by any other rule ends up with Jatin within a minute. */
  every(60000, sql("rm-pulse-routing", `do $$ declare r record; begin
    for r in
      select th.mailbox, th.gmail_thread_id, u.id new_id, u.name new_name
      from public.rm_threads th
      join public.rm_departments tp on lower(tp.mailbox)=lower(th.mailbox) and lower(tp.mailbox) like 'teampulse@%'
      join lateral (select coalesce((select m.subject from public.rm_messages m where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id limit 1),'') subj) sb on true
      join (values ('turnerbianca','jatin',false),('hansehome','jatin',false),('lightliving','jatin',false),('sissyboy','jatin',false),('blomus','jatin',false),('nourison','jatin',false),('rossman','jatin',false),('fancy','jatin',true),('iteminternational','jatin',false),('jja','ashish',true),('flairrugs','ashish',false),('deekhoorn','ashish',false),('loods','ashish',false),('liverpool','ashish',false),('eurogroup','ashish',false),('lightly','ashish',false),('floralis','ashish',false),('yuugen','ashish',false)) rt(kw, who_name, email_only)
        on (position(rt.kw in regexp_replace(lower(coalesce(th.counterpart_email,'')),'[^a-z0-9]','','g'))>0
            or (not rt.email_only and position(rt.kw in regexp_replace(lower(sb.subj),'[^a-z0-9]','','g'))>0))
      join public.rm_users u on u.dept_id=tp.id and u.active and lower(u.name) like rt.who_name||'%'
      where th.owner_id is null and coalesce(th.status,'new')='new' and coalesce(th.folder,'inbox')='inbox'
        and th.last_msg_at >= now() - interval '14 days' and coalesce(th.has_in,true)
        and th.counterpart_email is not null and th.counterpart_email not ilike '%@rugscreation.com'
    loop
      update public.rm_threads set owner_id=r.new_id, status='open', for_owner=null, updated_at=now()
       where mailbox=r.mailbox and gmail_thread_id=r.gmail_thread_id and owner_id is null;
      if found then insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text)
        values (r.mailbox, r.gmail_thread_id, null, 'assign', 'Auto-assigned to ' || r.new_name || ' \u2014 buyer list of Team Pulse'); end if;
    end loop;
    for r in
      select th.mailbox, th.gmail_thread_id, j.id new_id, j.name new_name
      from public.rm_threads th
      join public.rm_departments tp on lower(tp.mailbox)=lower(th.mailbox) and lower(tp.mailbox) like 'teampulse@%'
      join public.rm_users a on a.id=th.owner_id and lower(a.name) like 'ashok%' and a.dept_id=tp.id
      join public.rm_users j on j.dept_id=tp.id and j.active and lower(j.name) like 'jatin%'
      where coalesce(th.status,'new')<>'done' and coalesce(th.folder,'inbox') not in ('deleted','purged')
    loop
      update public.rm_threads set owner_id=r.new_id, updated_at=now()
       where mailbox=r.mailbox and gmail_thread_id=r.gmail_thread_id;
      insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text)
        values (r.mailbox, r.gmail_thread_id, null, 'assign', 'Moved from Ashok to ' || r.new_name || ' \u2014 Team Pulse rule');
    end loop; end $$;`));
  /* __buyerhandler 7 Dec 2026: the buyer's USUAL HANDLER. A new mail nobody was given by the alias / domain / name / trail rules
     (so it has been waiting 3+ minutes) goes to the one team member who handled 95% or more of that buyer's earlier conversations
     (at least 3 of them, last 12 months, same team). Never touches a mail that has an owner; skipped when that person is on leave. */
  every(60000, sql("rm-buyer-handler", `do $$ declare r record; begin
    for r in
      select th.mailbox, th.gmail_thread_id, h.owner_id new_id, u.name new_name, h.n, h.tot
      from public.rm_threads th
      join public.rm_departments dep on lower(dep.mailbox)=lower(th.mailbox) and dep.track_from is not null
      join lateral (select o.owner_id, o.n, o.tot from (
          select x.owner_id, count(*)::int n, (sum(count(*)) over ())::int tot from public.rm_threads x
          where lower(x.mailbox)=lower(th.mailbox) and lower(x.counterpart_email)=lower(th.counterpart_email)
            and x.owner_id is not null and x.gmail_thread_id<>th.gmail_thread_id and x.last_msg_at >= now() - interval '12 months'
          group by x.owner_id) o order by o.n desc limit 1) h on true
      join public.rm_users u on u.id=h.owner_id and u.dept_id=dep.id and u.active and u.role<>'Admin' and coalesce(u.on_leave::text,'') not in ('true','t')
      where th.owner_id is null and coalesce(th.status,'new')='new' and coalesce(th.folder,'inbox')='inbox'
        and th.last_msg_at >= now() - interval '2 days' and th.last_msg_at <= now() - interval '3 minutes'
        and coalesce(th.has_in,true) and th.counterpart_email is not null and th.counterpart_email not ilike '%@rugscreation.com'
        and h.tot >= 3 and h.n::numeric / h.tot >= 0.95
        and not exists (select 1 from public.rm_settings mf where mf.key = 'mgr_first_boxes' and jsonb_typeof(mf.value) = 'array' and mf.value ? lower(th.mailbox))   /* __designernoauto: manager-first team = no usual-handler either */
        and not exists (select 1 from public.rm_activity a where a.mailbox=th.mailbox and a.gmail_thread_id=th.gmail_thread_id and a.user_id is not null and a.kind in ('assign','take','transfer'))
    loop
      update public.rm_threads set owner_id=r.new_id, status='open', for_owner=null, updated_at=now()
       where mailbox=r.mailbox and gmail_thread_id=r.gmail_thread_id and owner_id is null;
      if found then insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text)
        values (r.mailbox, r.gmail_thread_id, null, 'assign', 'Auto-assigned to ' || r.new_name || ' \u2014 usual handler of this buyer (' || r.n || ' of ' || r.tot || ' earlier conversations)'); end if;
    end loop; end $$;`));
  /* __pulsegreet 9 Dec 2026 (R57, Priyanshu): TEAM PULSE - the buyer's own person owns the mail, whoever the greeting names.
     "Dear Jatin" / "Dear Ashish" -> that person (name rule). "Dear team", no greeting, or "Dear Shubham" (the manager, who sees all
     Team Pulse mail anyway) -> the buyer's person: Jatin or Ashish if he handled 95%+ of that buyer's conversations (at least 3,
     last 12 months, same email domain; exact address for gmail/yahoo/hotmail/outlook), else the Team Pulse buyer list.
     Moves only mail nobody owns (after 3 min, so alias/name rules go first) or mail an AUTOMATIC rule gave Shubham
     (nobody took/assigned/transferred it; Shubham replying does not keep it - the buyer's person owns it and sees the reply). A person's own choice is never touched (R29). */
  every(60000, sql("rm-pulse-greet", `do $$ declare r record; begin
    for r in
      select th.mailbox, th.gmail_thread_id, th.owner_id old_id, coalesce(h.owner_id, bl.uid) new_id, nu.name new_name,
             case when h.pinned then 'Buyer memory (set by admin) for ' || d.dom when h.owner_id is not null then 'usual person for this buyer (' || h.n || ' of ' || h.tot || ' earlier conversations)' else 'Team Pulse buyer list' end why
      from public.rm_threads th
      join public.rm_departments tp on lower(tp.mailbox)=lower(th.mailbox) and lower(tp.mailbox) like 'teampulse@%'
      left join public.rm_users ou on ou.id=th.owner_id
      cross join lateral (select lower(coalesce(public.rm_greet_name(m.body_text),'')) nm from public.rm_messages m
        where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id and m.direction='in' order by m.sent_at desc limit 1) g
      cross join lateral (select lower(split_part(th.counterpart_email,'@',2)) dom,
        lower(split_part(th.counterpart_email,'@',2)) in ('gmail.com','yahoo.com','hotmail.com','outlook.com','live.com','icloud.com','rediffmail.com') free) d
      left join lateral (select pu.id owner_id, 0 n, 0 tot, true pinned from (select (st.value->'pins'->>d.dom) uid from public.rm_settings st where st.key='buyer_memory') bm
          join public.rm_users pu on pu.id::text=bm.uid and pu.dept_id=tp.id and pu.active and coalesce(pu.on_leave::text,'') not in ('true','t')
        union all
        select o.owner_id, o.n, o.tot, false from (
          select x.owner_id, count(*)::int n, (sum(count(*)) over ())::int tot from public.rm_threads x
          join public.rm_users hu on hu.id=x.owner_id and hu.dept_id=tp.id and (lower(hu.name) like 'jatin%' or lower(hu.name) like 'ashish%')
          where lower(x.mailbox)=lower(th.mailbox) and x.gmail_thread_id<>th.gmail_thread_id
            and x.last_msg_at >= now() - interval '12 months'
            and (case when d.free then lower(x.counterpart_email)=lower(th.counterpart_email) else lower(split_part(x.counterpart_email,'@',2))=d.dom end)
          group by x.owner_id) o
        join public.rm_users hu2 on hu2.id=o.owner_id and hu2.active and coalesce(hu2.on_leave::text,'') not in ('true','t')
        where o.tot >= 3 and o.n::numeric / o.tot >= 0.95
        order by 4 desc, 2 desc limit 1) h on true
      left join lateral (select u.id uid from (values ('turnerbianca','jatin',false),('hansehome','jatin',false),('lightliving','jatin',false),('sissyboy','jatin',false),('blomus','jatin',false),('nourison','jatin',false),('rossman','jatin',false),('fancy','jatin',true),('iteminternational','jatin',false),('jja','ashish',true),('flairrugs','ashish',false),('deekhoorn','ashish',false),('loods','ashish',false),('liverpool','ashish',false),('eurogroup','ashish',false),('lightly','ashish',false),('floralis','ashish',false),('yuugen','ashish',false)) rt(kw, who_name, email_only)
          join public.rm_users u on u.dept_id=tp.id and u.active and lower(u.name) like rt.who_name||'%'
          where position(rt.kw in regexp_replace(lower(coalesce(th.counterpart_email,'')),'[^a-z0-9]','','g'))>0
             or (not rt.email_only and position(rt.kw in regexp_replace(lower(coalesce((select m.subject from public.rm_messages m where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id limit 1),'')),'[^a-z0-9]','','g'))>0)
          limit 1) bl on true
      join public.rm_users nu on nu.id=coalesce(h.owner_id, bl.uid)
      where coalesce(th.folder,'inbox')='inbox' and coalesce(th.status,'new')<>'done' and coalesce(th.has_in,true)
        and th.last_msg_at >= now() - interval '2 days'
        and th.counterpart_email is not null and th.counterpart_email not ilike '%@rugscreation.com'
        and g.nm not in ('jatin','ashish','ashok')
        and th.owner_id is distinct from coalesce(h.owner_id, bl.uid)
        and not exists (select 1 from public.rm_activity a where a.mailbox=th.mailbox and a.gmail_thread_id=th.gmail_thread_id and a.user_id is not null and a.kind in ('assign','take','transfer'))
        and ( (th.owner_id is null and coalesce(th.status,'new')='new' and th.last_msg_at <= now() - interval '3 minutes')
           or lower(coalesce(ou.name,'')) like 'shubham%' )
    loop
      update public.rm_threads set owner_id=r.new_id, status=case when coalesce(status,'new')='new' then 'open' else status end, for_owner=null, updated_at=now()
       where mailbox=r.mailbox and gmail_thread_id=r.gmail_thread_id and owner_id is not distinct from r.old_id;
      if found then insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text)
        values (r.mailbox, r.gmail_thread_id, null, 'assign', 'Auto-assigned to ' || r.new_name || ' — ' || r.why || ' (R57); Shubham still sees it'); end if;
    end loop; end $$;`));
  /* __buyermemory 9 Dec 2026 (R57): Admin -> Buyer memory. Every 15 min the office server writes into rm_settings 'buyer_memory':
     auto  = per Team Pulse buyer domain (exact address for gmail/yahoo/...), how many conversations Jatin / Ashish owned in 12 months,
             and who gets the buyer (95%+ of at least 3);
     audit = the score of that rule on the last 30 days: (a) mails the rule gave somebody, kept vs moved by a person afterwards;
             (b) back-test: Team Pulse conversations a PERSON decided (assign/take/transfer, or the owner replied), and whether the rule
             would have picked the same person. pins (set by the admin on that page) are never touched here. */
  every(900000, sql("rm-buyer-memory", `do $$ declare a jsonb; au jsonb; tp_mb text; begin
    select mailbox into tp_mb from public.rm_departments where lower(mailbox) like 'teampulse@%' limit 1;
    if tp_mb is null then return; end if;
    with t as (select case when lower(split_part(x.counterpart_email,'@',2)) in ('gmail.com','yahoo.com','hotmail.com','outlook.com','live.com','icloud.com','rediffmail.com')
                  then lower(x.counterpart_email) else lower(split_part(x.counterpart_email,'@',2)) end dom, u.id uid, u.name
             from public.rm_threads x join public.rm_users u on u.id=x.owner_id and (lower(u.name) like 'jatin%' or lower(u.name) like 'ashish%')
             where lower(x.mailbox)=lower(tp_mb) and x.last_msg_at >= now()-interval '12 months'
               and x.counterpart_email is not null and x.counterpart_email not ilike '%@rugscreation.com'),
         c as (select dom, uid, name, count(*)::int n, sum(count(*)) over (partition by dom)::int tot from t group by dom, uid, name),
         top as (select distinct on (dom) dom, uid, name, n, tot from c order by dom, n desc)
    select coalesce(jsonb_agg(jsonb_build_object('dom',dom,'uid',uid,'who',name,'n',n,'tot',tot,'ok',(tot>=3 and n::numeric/tot>=0.95)) order by tot desc),'[]'::jsonb) into a from top;
    with gave as (select ac.gmail_thread_id, ac.at, u.id uid from public.rm_activity ac join public.rm_users u on ac.text like 'Auto-assigned to ' || u.name || ' %'
                  where lower(ac.mailbox)=lower(tp_mb) and ac.user_id is null and ac.at >= now()-interval '30 days'
                    and (ac.text like '%usual handler%' or ac.text like '%(R57)%')),
         kept as (select g.*, (th.owner_id=g.uid and not exists (select 1 from public.rm_activity b where b.mailbox=th.mailbox and b.gmail_thread_id=g.gmail_thread_id
                   and b.user_id is not null and b.kind in ('assign','take','transfer') and b.at>g.at)) ok
                  from gave g join public.rm_threads th on lower(th.mailbox)=lower(tp_mb) and th.gmail_thread_id=g.gmail_thread_id),
         truth as (select th.gmail_thread_id, th.owner_id, case when lower(split_part(th.counterpart_email,'@',2)) in ('gmail.com','yahoo.com','hotmail.com','outlook.com','live.com','icloud.com','rediffmail.com')
                     then lower(th.counterpart_email) else lower(split_part(th.counterpart_email,'@',2)) end dom
                   from public.rm_threads th join public.rm_users u on u.id=th.owner_id and (lower(u.name) like 'jatin%' or lower(u.name) like 'ashish%')
                   where lower(th.mailbox)=lower(tp_mb) and th.last_msg_at >= now()-interval '30 days'
                     and th.counterpart_email is not null and th.counterpart_email not ilike '%@rugscreation.com'
                     and (exists (select 1 from public.rm_activity b where b.mailbox=th.mailbox and b.gmail_thread_id=th.gmail_thread_id and b.user_id is not null and b.kind in ('assign','take','transfer'))
                       or exists (select 1 from public.rm_messages m where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id and m.direction='out' and m.sent_by=th.owner_id))),
         pred as (select tr.*, (select o.uid from (select x.owner_id uid, count(*) n, sum(count(*)) over () tot from public.rm_threads x
                     join public.rm_users u on u.id=x.owner_id and (lower(u.name) like 'jatin%' or lower(u.name) like 'ashish%')
                     where lower(x.mailbox)=lower(tp_mb) and x.gmail_thread_id<>tr.gmail_thread_id and x.last_msg_at >= now()-interval '12 months'
                       and (case when position('@' in tr.dom)>0 then lower(x.counterpart_email)=tr.dom else lower(split_part(x.counterpart_email,'@',2))=tr.dom end)
                     group by x.owner_id) o where o.tot>=3 and o.n::numeric/o.tot>=0.95 order by o.n desc limit 1) p from truth tr)
    select jsonb_build_object(
      'given',(select count(*) from kept),'kept',(select count(*) from kept where ok),
      'tested',(select count(*) from pred),'covered',(select count(*) from pred where p is not null),
      'right',(select count(*) from pred where p=owner_id),
      'wrong',(select coalesce(jsonb_agg(jsonb_build_object('dom',dom,'thread',gmail_thread_id)),'[]'::jsonb) from (select * from pred where p is not null and p<>owner_id limit 20) w)) into au;
    insert into public.rm_settings(key, value, updated_at) values ('buyer_memory', jsonb_build_object('pins','{}'::jsonb,'auto',a,'audit',au,'at',now()), now())
    on conflict (key) do update set value = jsonb_build_object('pins',coalesce(public.rm_settings.value->'pins','{}'::jsonb),'auto',a,'audit',au,'at',now()), updated_at=now();
  end $$;`));
  every(300000, sql("rm-keyword-topics", "select public.rm_keyword_topics(300, false)"));
  every(300000, sql("rm-ooo-tick", "select public.rm_ooo_tick()"));
  every(600000, sql("rm-sync-recheck", "select public.rm_sync_recheck()"));
  /* 18 Dec 2026 __mailwatch: delivery trace + stalled-sync watchdog; isolated so it can never stop the server */
  try { const w = await import("./mail-watch.mjs"); w.start({ pool, log, cronCall, handler, restart: restartWhenIdle }); } catch (e) { log("mail-watch is off:", e.message); }
}

/* ---- 23 Nov 2026: put back any primary key this database is missing ----
   A pg_dump restored without its constraints leaves tables with no primary key, and then an
   upsert has nothing to match on - that is what killed saving the Admin page on the office
   server ("upsert without onConflict is not supported by the shim"). The shim now copes on its
   own, so this is only to put the database right. It is deliberately timid: a key is added ONLY
   when the columns hold no NULLs and no duplicates, every table is handled on its own, and a
   failure is logged and skipped. Nothing outside the rm_ tables is touched. */
async function ensureKeys() {
  const { KEYS } = await import("./sbshim.mjs");
  let made = 0, skipped = 0;
  for (const [t, cols] of Object.entries(KEYS)) {
    try {
      const ex = await pool.query("select to_regclass('public.' || $1) is not null as there, (select count(*) from pg_index i where i.indrelid = ('public.' || quote_ident($1))::regclass and i.indisprimary) as pk", [t]);
      if (!ex.rows[0].there) continue;                 // table not in this database
      if (Number(ex.rows[0].pk) > 0) continue;         // already has one
      const list = cols.map((c) => '"' + c + '"').join(", ");
      const nulls = await pool.query(`select count(*)::int n from public."${t}" where ` + cols.map((c) => `"${c}" is null`).join(" or "));
      if (nulls.rows[0].n) { skipped++; log("key check:", t, "- NOT added,", nulls.rows[0].n, "row(s) have an empty", cols.join("/")); continue; }
      const dup = await pool.query(`select count(*)::int n from (select 1 from public."${t}" group by ${list} having count(*) > 1) d`);
      if (dup.rows[0].n) { skipped++; log("key check:", t, "- NOT added,", dup.rows[0].n, "duplicate value(s) of", cols.join("+")); continue; }
      /* Adding a primary key locks the table while the index is built. On a big table that
         would stop the whole mailbox answering, so a large table is left alone unless somebody
         asks for it, and we never wait more than 3 seconds for the lock. */
      const big = (await pool.query(`select count(*)::int n from (select 1 from public."${t}" limit 60000) z`)).rows[0].n;
      if (big >= 50000 && process.env.KEYREPAIR_BIG !== "1") { skipped++; log("key check:", t, "- NOT added, too big to lock during the day (set KEYREPAIR_BIG=1 to allow it)"); continue; }
      const t0 = Date.now();
      const c = await pool.connect();
      try {
        await c.query("set lock_timeout = '3s'");
        await c.query(`alter table public."${t}" add primary key (${list})`);
        made++; log("key check:", t, "- primary key (" + cols.join(", ") + ") added in", Date.now() - t0, "ms");
      } finally { c.release(); }
    } catch (e) { skipped++; log("key check:", t, "- could not add the key:", e.message); }
  }
  log("key check finished:", made, "added,", skipped, "left alone");
}
if (process.env.KEYREPAIR_OFF === "1") log("key check is OFF (KEYREPAIR_OFF=1)");
else setTimeout(() => ensureKeys().catch((e) => log("key check failed:", e.message)), 5000);

/* ---- 24 Nov 2026: one-time repairs ----------------------------------------------------
   A job here runs ONCE on this database and then never again: it writes itself down in
   rm_settings ("job_<id>"), and the next start sees that and does nothing. Before it changes
   anything it saves the old values in rm_settings ("undo_<id>"), so it can be put back
   exactly. It also refuses to run if the number of conversations it finds is not close to
   what was expected, because that means the data is not what the job was written for.
   Everything happens in ONE transaction, so a crash can never leave it half done.

   reopen-bulk-done-2026-11-16: on 16 Nov between 13:40 and 14:00 UTC (19:10-19:30 IST) 367
   Team Alpha conversations were marked done in one go. In 178 of them the BUYER wrote last and
   nobody had answered, so real work was closed and disappeared from the work lists. Those 178
   are put back to waiting. Nothing else is touched - not the owner, not read/unread, not the
   folder - and the mail itself is never moved or changed. */
const ONETIME = [{
  id: "reopen-bulk-done-2026-11-16",
  box: "teamalpha@rugscreation.com",
  min: 50, max: 400,
  note: "Reopened by system: marked done by mistake on 16 Nov",
  // done threads of that mailbox, closed inside that half hour, still in the Inbox,
  // whose NEWEST message came in (the buyer wrote last and was never answered)
  find: `select t.gmail_thread_id as id, t.status, t.done_at, t.owner_id
           from public.rm_threads t
          where t.mailbox = $1
            and t.status = 'done'
            and t.done_at >= '2026-11-16 13:40:00+00'
            and t.done_at <  '2026-11-16 14:00:00+00'
            and coalesce(t.folder, 'inbox') = 'inbox'
            and (select m.direction from public.rm_messages m
                  where m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id
                  order by m.sent_at desc, m.gmail_id desc limit 1) = 'in'
          order by t.gmail_thread_id`
}];

async function oneTimeJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("set statement_timeout = '180s'");
    await c.query("begin");
    const rows = (await c.query(j.find, [j.box])).rows;
    if (rows.length < j.min || rows.length > j.max) {
      await c.query("rollback");
      return log("one-time job", j.id, "- NOT run:", rows.length, "conversations found, expected between", j.min, "and", j.max, "- the data is not what this job was written for, so nothing was changed");
    }
    const ids = rows.map((r) => r.id);
    /* keep the old status and done_at first, so this can be undone exactly */
    const keep = { at: new Date().toISOString(), mailbox: j.box, threads: rows.map((r) => ({ id: r.id, status: r.status, done_at: r.done_at })) };
    await put(c, undo, keep);
    /* the same rule the sync uses when a new mail reopens a closed conversation:
       somebody owns it -> open, nobody owns it -> new (waiting to be given out) */
    const n = (await c.query(
      `update public.rm_threads
          set status = case when owner_id is null then 'new' else 'open' end,
              done_at = null,
              updated_at = now()
        where mailbox = $1 and gmail_thread_id = any($2::text[])`, [j.box, ids])).rowCount;
    await c.query(
      `insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at)
       select $1, x, null, 'reopen', $2, now() from unnest($3::text[]) as x`, [j.box, j.note, ids]);
    await put(c, mark, { at: new Date().toISOString(), reopened: n, undo_key: undo });
    await c.query("commit");
    log("one-time job", j.id, "- done:", n, "conversations put back to waiting; the old values are in rm_settings." + undo);
  } catch (e) {
    try { await c.query("rollback"); } catch {}
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
/* written this way (delete, then insert) so it also works on a database whose rm_settings
   has lost its primary key - an upsert there has nothing to match on */
async function put(c, key, value) {
  await c.query("delete from public.rm_settings where key = $1", [key]);
  await c.query("insert into public.rm_settings (key, value, updated_at) values ($1, $2::jsonb, now())", [key, JSON.stringify(value)]);
}

/* ---- 24 Nov 2026: dry run, nothing is changed (see server/patch-onetime-inbox-report.js) ---- */
const REPORTS = [{
  id: "restore-inbox-after-reply-2026-11-24",
  parts: [{
    name: "in the Sent folder although somebody sent us mail in them",
    sql: `select t.mailbox, t.gmail_thread_id as id, t.subject, t.last_msg_at,
                  (t.last_msg_at > now() - interval '60 days') as in_window
             from public.rm_threads t
            where coalesce(t.folder, 'inbox') = 'sent'
              and exists (select 1 from public.rm_messages m
                           where m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id
                             and (m.direction = 'in' or (m.sent_by is null and lower(coalesce(m.from_email,'')) <> lower(t.mailbox))))
            order by t.last_msg_at desc`
  }, {
    name: "a colleague wrote back but the conversation stayed Done (last 60 days)",
    sql: `select t.mailbox, t.gmail_thread_id as id, t.subject, t.last_msg_at, true as in_window
             from public.rm_threads t
            where t.status = 'done' and coalesce(t.folder, 'inbox') = 'inbox'
              and t.last_msg_at > now() - interval '60 days'
              and t.done_at is not null and t.last_msg_at > t.done_at
              and (select m.direction from public.rm_messages m
                    where m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id
                    order by m.sent_at desc, m.gmail_id desc limit 1) = 'out'
              and (select (m.sent_by is null and lower(coalesce(m.from_email,'')) <> lower(t.mailbox))
                     from public.rm_messages m
                    where m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id
                    order by m.sent_at desc, m.gmail_id desc limit 1)
            order by t.last_msg_at desc`
  }]
}];

async function oneTimeReportJob(j) {
  const mark = "report_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set statement_timeout = '120s'");
    const out = { at: new Date().toISOString(), note: "dry run only - nothing was changed", parts: [] };
    for (const part of j.parts) {
      const rows = (await c.query(part.sql)).rows;
      const per = {};
      rows.forEach((r) => { per[r.mailbox] = (per[r.mailbox] || 0) + 1; });
      const p = {
        what: part.name,
        total: rows.length,
        inside_the_60_day_inbox_window: rows.filter((r) => r.in_window).length,
        older: rows.filter((r) => !r.in_window).length,
        per_mailbox: per,
        samples: rows.slice(0, 10).map((r) => ({ mailbox: r.mailbox, id: r.id, subject: String(r.subject || "").slice(0, 120) })),
        ids: rows.map((r) => r.mailbox + "|" + r.id).slice(0, 5000)
      };
      out.parts.push(p);
      log("dry run", j.id, "-", part.name + ":", p.total, "conversations",
        p.total ? "(" + Object.keys(per).map((k) => k.split("@")[0] + " " + per[k]).join(", ") + ")" : "");
      p.samples.forEach((x) => log("   e.g.", x.mailbox.split("@")[0], x.subject));
    }
    await put(c, mark, out);
    log("dry run", j.id, "- written to rm_settings." + mark + "; NOTHING was changed");
  } catch (e) {
    log("dry run", j.id, "failed (nothing was changed):", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF === "1") log("one-time repairs are OFF (ONETIME_OFF=1)");
else setTimeout(async () => {
  for (const j of ONETIME) await oneTimeJob(j).catch((e) => log("one-time job", j.id, "error:", e.message));
  for (const j of REPORTS) await oneTimeReportJob(j).catch((e) => log("dry run", j.id, "error:", e.message));
}, 9000);
/* __jobsarchive 14 Dec 2026 (audit R4): 13 finished one-time jobs (25 Nov - 10 Dec) moved to server/jobs-archive/jobs-done-2026-12-14.mjs - not loaded. */

/* ---- 24 Nov 2026: where "Report a problem" lands ----------------------------------------
   One small table. It is created here rather than by hand, because this server is the only
   thing that can reach the office database. Created once; after that the statement does
   nothing. The admin reads it in Rugs Email -> Admin -> Problems. */
/* 9 Dec 2026 (audit P1-1): one row per mail the app sent, kept 30 days */
async function sendIdsTable() {
  try {
    await pool.query("create table if not exists public.rm_send_ids (client_id text primary key, mailbox text, result jsonb, at timestamptz not null default now())");
    await pool.query("delete from public.rm_send_ids where at < now() - interval '30 days'");
  } catch (e) { log("send-once table:", e.message); }
}
setTimeout(() => sendIdsTable().catch(() => {}), 6000);
setInterval(() => sendIdsTable().catch(() => {}), 86400000);
async function reportsTable() {
  try {
    await pool.query(`create table if not exists public.rm_reports (
      id bigserial primary key,
      user_id text,
      mailbox text,
      gmail_thread_id text,
      note text,
      page text,
      build text,
      agent text,
      switched_by text,
      at timestamptz not null default now(),
      done_at timestamptz,
      done_by text)`);
    await pool.query("create index if not exists rm_reports_at on public.rm_reports (at desc)");
  } catch (e) { log("problem reports table:", e.message); }
}
setTimeout(() => reportsTable().catch((e) => log("problem reports table failed:", e.message)), 7000);

/* ---- 24 Nov 2026: the index that makes searching the mail TEXT possible ----------------
   Searching inside the mail text means reading rm_messages.body_text, which Postgres keeps
   out of line (TOAST): on the live data that is a 2.2 GB read and about 10 seconds per
   search - far too slow, and far too heavy for this little server, which is exactly the kind
   of thing that used to make Rugs Email answer "the mail server was busy".

   A trigram index fixes it. Measured on a full copy of the live database (349,164 messages):
   built in 175 seconds, 468 MB on disk, and a search then takes 0.7 s instead of 10 s.

   Until this index exists, rugs-mail-list's "find" action simply does not look inside the
   mail text (it answers "text": false and the app says so) - so nothing breaks either way.

   It is built with CREATE INDEX CONCURRENTLY, which does NOT lock the table: people can read
   and write mail normally the whole time. If it is interrupted it leaves an unusable index
   behind; that is detected and dropped, and the next start tries again. */
async function searchIndex() {
  const mark = "job_search-index-2026-11-24";
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  try {
    const st = fs.statfsSync(here);
    const freeGB = (st.bsize * st.bavail) / 1073741824;
    if (freeGB < 3) return log("search index - NOT built: only", freeGB.toFixed(1), "GB free on this disk (it needs about 0.5 GB, and 3 GB free to be safe)");
  } catch { /* older Node: no disk check, carry on */ }
  const c = await pool.connect();
  try {
    const sz = (await pool.query("select pg_total_relation_size('public.rm_messages') b")).rows[0].b;
    if (Number(sz) > 12 * 1073741824) return log("search index - NOT built: rm_messages is", (Number(sz) / 1073741824).toFixed(1), "GB, bigger than this job was written for");
    /* an unusable leftover from an interrupted build */
    const bad = await pool.query("select c.relname from pg_class c join pg_index i on i.indexrelid = c.oid where c.relname = 'rm_msg_body_trgm' and not i.indisvalid");
    if (bad.rowCount) { await c.query("drop index if exists public.rm_msg_body_trgm"); log("search index - dropped an unfinished index from an earlier try"); }
    await c.query("create extension if not exists pg_trgm");
    const t0 = Date.now();
    await c.query("set lock_timeout = '30s'");
    await c.query("set statement_timeout = 0");                 // a real build takes minutes
    await c.query("set maintenance_work_mem = '256MB'");
    log("search index - building it now (people can keep using their mail; it takes a few minutes)");
    await c.query("create index concurrently if not exists rm_msg_body_trgm on public.rm_messages using gin (body_text gin_trgm_ops)");
    const ok = (await pool.query("select i.indisvalid v from pg_class c join pg_index i on i.indexrelid = c.oid where c.relname = 'rm_msg_body_trgm'")).rows[0];
    if (!ok || !ok.v) throw new Error("the index was built but is not usable");
    const size = (await pool.query("select pg_size_pretty(pg_relation_size('public.rm_msg_body_trgm')) s")).rows[0].s;
    await put(c, mark, { at: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), size });
    log("search index - done in", Math.round((Date.now() - t0) / 1000), "s,", size, "- searching the mail text is now fast");
  } catch (e) {
    log("search index - NOT built (searching the mail text stays off, everything else works):", e.message);
    try { await c.query("drop index if exists public.rm_msg_body_trgm"); } catch {}
  } finally { c.release(); }
}
/* __sec13 13 Dec 2026 (audit R5): opening a conversation reads rm_messages by mailbox + conversation id. If no index starts
   with those two columns, build one (concurrently, so nobody waits). If one already exists, nothing is done. */
async function threadIndex() {
  const have = await pool.query(`select 1 from pg_index i join pg_class t on t.oid = i.indrelid and t.relname = 'rm_messages'
     join pg_attribute a1 on a1.attrelid = t.oid and a1.attnum = i.indkey[0] join pg_attribute a2 on a2.attrelid = t.oid and a2.attnum = i.indkey[1]
     where i.indisvalid and a1.attname = 'mailbox' and a2.attname = 'gmail_thread_id' limit 1`);
  if (have.rowCount) return log("thread index - already there, nothing to do");
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '30s'"); await c.query("set statement_timeout = 0");
    await c.query("drop index if exists public.rm_messages_box_thread");   /* leftover of an interrupted try (it was not valid) */
    const t0 = Date.now(); log("thread index - building it now (people keep working)");
    await c.query("create index concurrently if not exists rm_messages_box_thread on public.rm_messages (mailbox, gmail_thread_id, sent_at)");
    log("thread index - done in", Math.round((Date.now() - t0) / 1000), "s - opening a conversation reads the database faster");
  } catch (e) { log("thread index - NOT built (nothing else changes):", e.message); try { await c.query("drop index if exists public.rm_messages_box_thread"); } catch {} }
  finally { c.release(); }
}
if (process.env.THREADINDEX_OFF !== "1") setTimeout(() => threadIndex().catch((e) => log("thread index error:", e.message)), 150000);
if (process.env.SEARCHINDEX_OFF === "1") log("the search index job is OFF (SEARCHINDEX_OFF=1)");
else setTimeout(() => searchIndex().catch((e) => log("search index error:", e.message)), 60000);




/* ---- 25 Nov 2026: answers are gzipped when the browser accepts it   __gzip:start ----
   Opening a heavy conversation sent back 2-4 MB of JSON uncompressed; a list page 3.4 MB.
   Level 5 costs a few milliseconds and saves most of those bytes. Small answers, and
   anything already encoded, are left exactly as they were. */
const GZ_MIN = 1024;
const gzipAsync = (b) => new Promise((ok, no) => zlib.gzip(b, { level: 5 }, (e, r) => (e ? no(e) : ok(r))));   /* __speed10 (Codex #152) */
async function gzipFor(rq, headers, body) {
  try {
    if (!body || body.length < GZ_MIN) return null;
    const ae = String(rq.headers["accept-encoding"] || "");
    if (!/\bgzip\b/i.test(ae)) return null;
    const h = {}; for (const k in headers) h[k.toLowerCase()] = headers[k];
    if (h["content-encoding"]) return null;
    const type = String(h["content-type"] || "");
    if (type && !/json|text|javascript|xml|html|csv/i.test(type)) return null;
    return await gzipAsync(body);
  } catch (e) { return null; }
}
/* __gzip:end */

/* ---- 25 Nov 2026: Gmail vs the database since 21 Nov   __recon:start ---------------- */
const RECON = {
  id: "reconcile-gmail-21nov-2026-11-25",
  since: Date.parse("2026-11-21T00:00:00Z"),
  look: { box: "designer@rugscreation.com", gmail_id: "1a207622f7acfac1",
          rfc: "<a493c4891c27b66642df590224ca2b1f@mail.gmail.com>", subject: "Geo Chenille Cushion" },
  max_rewind: 2000
};
/* a Gmail token for one mailbox, read-only - the same service account the sync uses */
async function reconToken(user) {
  const key = JSON.parse(process.env.RUGS_SA_JSON || "{}");
  if (!key.client_email) throw new Error("no Gmail key on this server");
  const b64u = (b) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64u(JSON.stringify({ iss: key.client_email, sub: user,
    scope: "https://www.googleapis.com/auth/gmail.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const sig = crypto.createSign("RSA-SHA256").update(head + "." + body).sign(key.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=" + head + "." + body + "." + b64u(sig) });
  const j = await r.json();
  if (!j.access_token) throw new Error(String(j.error_description || j.error || "no token"));
  return j.access_token;
}
async function reconList(tok, afterEpochS) {
  const out = [];
  let page = "";
  for (let i = 0; i < 40; i++) {
    const u = "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=500&q=" +
      encodeURIComponent("after:" + afterEpochS) + (page ? "&pageToken=" + page : "");
    const r = await fetch(u, { headers: { authorization: "Bearer " + tok } });
    if (!r.ok) throw new Error("Gmail list " + r.status);
    const j = await r.json();
    (j.messages || []).forEach((m) => out.push(m.id));
    page = j.nextPageToken || "";
    if (!page) break;
  }
  return out;
}
async function reconJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const out = { at: new Date().toISOString(), since: new Date(j.since).toISOString(), boxes: {}, looked_for: {} };
  try {
    /* ---- 1. the one mail that was reported ---- */
    const m1 = (await pool.query(
      `select mailbox, gmail_id, gmail_thread_id, from_email, sent_at, left(subject,60) subject
         from public.rm_messages where gmail_id = $1 or rfc_message_id = $2`,
      [j.look.gmail_id, j.look.rfc])).rows;
    const t1 = (await pool.query(
      `select mailbox, gmail_thread_id, left(subject,60) subject, folder, status, owner_id, unread, msg_count, last_msg_at
         from public.rm_threads where mailbox = $1 and gmail_thread_id = $2`,
      [j.look.box, j.look.gmail_id])).rows;
    out.looked_for = { message: m1, thread: t1,
      in_db: m1.length > 0,
      note: m1.length ? "the message IS in the database" : "the message is NOT in the database" };
    log("reconcile", j.id, "- the reported mail:", out.looked_for.note,
      m1.length ? "(thread " + m1[0].gmail_thread_id + ")" : "",
      t1.length ? "| conversation folder " + t1[0].folder + ", status " + t1[0].status + ", owner " + (t1[0].owner_id || "nobody") : "");
    /* ---- 2. all nine mailboxes, Gmail vs the database ---- */
    const boxes = (await pool.query("select mailbox from public.rm_departments order by mailbox")).rows.map((r) => r.mailbox);
    const afterS = Math.floor(j.since / 1000);
    const rewind = [];
    for (const box of boxes) {
      const b = { gmail: 0, in_db: 0, missing: 0, samples: [], error: "" };
      try {
        const tok = await reconToken(box);
        const ids = await reconList(tok, afterS);
        b.gmail = ids.length;
        if (ids.length) {
          const have = (await pool.query(
            "select gmail_id from public.rm_messages where mailbox = $1 and gmail_id = any($2::text[])",
            [box, ids])).rows.map((r) => r.gmail_id);
          const hs = new Set(have);
          b.in_db = have.length;
          const miss = ids.filter((x) => !hs.has(x));
          b.missing = miss.length;
          b.samples = miss.slice(0, 10);
          if (miss.length) rewind.push({ box: box, n: miss.length });
        }
      } catch (e) { b.error = String(e.message || e).slice(0, 140); }
      out.boxes[box] = b;
      log("reconcile", box.split("@")[0], "- Gmail", b.gmail, "| in the database", b.in_db, "| MISSING", b.missing,
        b.error ? "| error: " + b.error : "");
    }
    out.total_missing = Object.values(out.boxes).reduce((a, b) => a + b.missing, 0);
    /* ---- 3. import what is missing, by letting the sync walk that window again ---- */
    out.imported = [];
    for (const r of rewind) {
      if (r.n > j.max_rewind) { out.imported.push({ box: r.box, done: false, why: r.n + " missing is more than " + j.max_rewind + " - left alone" }); continue; }
      const cur = (await pool.query("select mailbox, cursor_s, back_s, status, note from public.rm_mailboxes where mailbox = $1", [r.box])).rows[0];
      out.imported.push({ box: r.box, missing: r.n, cursor_was: cur ? cur.cursor_s : null, back_was: cur ? cur.back_s : null });
      await pool.query(
        "update public.rm_mailboxes set cursor_s = $2, status = 'backfilling', note = $3 where mailbox = $1",
        [r.box, String(afterS), "re-reading from 21 Nov to pick up " + r.n + " missing mail (" + j.id + ")"]);
    }
    await put(pool, undo, { at: new Date().toISOString(),
      note: "put a mailbox back with: update rm_mailboxes set cursor_s = <cursor_was>, back_s = <back_was> where mailbox = <box>",
      rows: out.imported });
    out.summary = "the reported mail " + (out.looked_for.in_db ? "IS" : "is NOT") + " in the database; " +
      out.total_missing + " Gmail messages since 21 Nov were not stored; " +
      out.imported.filter((x) => x.done !== false).length + " mailbox(es) set to re-read that window";
    await put(pool, mark, out);
    log("reconcile", j.id, "- done:", out.summary);
  } catch (e) {
    log("reconcile", j.id, "FAILED:", e.message);
    try { await put(pool, mark, { at: new Date().toISOString(), summary: "FAILED: " + e.message, partial: out }); } catch (x) {}
  }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => reconJob(RECON).catch((e) => log("reconcile error:", e.message)), 25000);
/* __recon:end */












/* ---- 12 Dec 2026: Team Pulse mail since 1 PM IST   __tpresync:start -------------------
   Reported by the user (Priyanshu) for Ashish: mail in teampulse@ shows in Gmail in the browser
   but not in Rugs Email since about 1 PM IST today. This job, once:
   1. lists every Gmail message in teampulse@ since 1 PM IST (same filter the sync uses),
   2. counts how many are not in the database, and for those that ARE stored, where their
      conversation sits (folder / Done / ignored) so a display problem can be told apart,
   3. if any are missing, winds the sync cursor back to 12:50 IST so the server's own sync
      reads that window again (the sync skips what is already stored, nothing is duplicated),
   4. checks again every 2 minutes for up to 20 minutes and writes the final numbers.
   Nothing else is changed. Report: Admin -> Server -> jobs, key report_<id>. Undo: undo_<id>. */
const TPRESYNC = {
  id: "teampulse-resync-2026-12-12",
  box: "teampulse@rugscreation.com",
  since: Date.parse("2026-12-12T07:30:00Z"),   /* 1:00 PM IST */
  tries: 10, gap_ms: 120000, max_rewind: 3000
};
async function tpList(tok, afterS) {
  const out = [];
  let page = "";
  for (let i = 0; i < 20; i++) {
    const u = "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=500&q=" +
      encodeURIComponent("after:" + afterS + " -in:chats -in:spam -in:trash") + (page ? "&pageToken=" + page : "");
    const r = await fetch(u, { headers: { authorization: "Bearer " + tok } });
    if (!r.ok) throw new Error("Gmail list " + r.status);
    const j = await r.json();
    (j.messages || []).forEach((m) => out.push({ id: m.id, tid: m.threadId }));
    page = j.nextPageToken || "";
    if (!page) break;
  }
  return out;
}
async function tpCount(j, list) {
  const ids = list.map((x) => x.id);
  const have = ids.length ? (await pool.query(
    "select gmail_id from public.rm_messages where mailbox = $1 and gmail_id = any($2::text[])", [j.box, ids])).rows.map((r) => r.gmail_id) : [];
  const hs = new Set(have);
  const miss = list.filter((x) => !hs.has(x.id));
  return { gmail: ids.length, in_db: have.length, missing: miss.length, samples: miss.slice(0, 15).map((x) => x.id) };
}
async function tpResyncJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id, rep = "report_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  await put(pool, mark, { at: new Date().toISOString(), summary: "started" });
  const out = { at: new Date().toISOString(), mailbox: j.box, since: new Date(j.since).toISOString() };
  try {
    const afterS = Math.floor(j.since / 1000);
    const tok = await reconToken(j.box);
    const list = await tpList(tok, afterS);
    out.before = await tpCount(j, list);
    const mb = (await pool.query("select cursor_s, back_s, status, note, last_sync from public.rm_mailboxes where mailbox = $1", [j.box])).rows[0] || null;
    out.mailbox_row = mb;
    out.cursor_hours_behind = mb && mb.cursor_s ? Math.round((Date.now() / 1000 - Number(mb.cursor_s)) / 360) / 10 : null;
    /* where the stored ones are, so "stored but hidden" shows up */
    out.where = (await pool.query(
      `select coalesce(t.folder,'inbox') folder, coalesce(t.status,'new') status,
              (coalesce(t.cats,'[]'::jsonb) ? 'ignored') ignored, count(distinct m.gmail_thread_id)::int conversations, count(*)::int mails
         from public.rm_messages m
         left join public.rm_threads t on t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id
        where m.mailbox = $1 and m.sent_at >= $2
        group by 1, 2, 3 order by mails desc`, [j.box, new Date(j.since).toISOString()])).rows;
    out.no_conversation_row = (await pool.query(
      `select count(*)::int n from public.rm_messages m
        where m.mailbox = $1 and m.sent_at >= $2
          and not exists (select 1 from public.rm_threads t where t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id)`,
      [j.box, new Date(j.since).toISOString()])).rows[0].n;
    log("tp resync", "- Gmail", out.before.gmail, "| in the database", out.before.in_db, "| MISSING", out.before.missing,
      "| sync cursor", out.cursor_hours_behind, "hour(s) behind | conversations with no row:", out.no_conversation_row);
    if (out.before.missing && out.before.missing <= j.max_rewind) {
      const to = afterS - 600;
      const was = mb && mb.cursor_s ? Number(mb.cursor_s) : null;
      await put(pool, undo, { at: new Date().toISOString(), mailbox: j.box, cursor_was: was, back_was: mb ? mb.back_s : null,
        note: "the sync moves the cursor forward again by itself; only put it back by hand if it is stuck" });
      if (was === null || was > to) {
        await pool.query("update public.rm_mailboxes set cursor_s = $2, status = 'backfilling', note = $3 where mailbox = $1",
          [j.box, String(to), (j.note || "re-reading from 12:50 IST 12 Dec") + " to pick up " + out.before.missing + " missing mail (" + j.id + ")"]);
        out.cursor_set_to = new Date(to * 1000).toISOString();
      } else out.cursor_set_to = "left alone, it was already behind 12:50 IST";
      log("tp resync", "- sync wound back to 12:50 IST; checking every", j.gap_ms / 1000, "s");
      let now = out.before;
      for (let i = 0; i < j.tries && now.missing; i++) {
        await new Promise((r) => setTimeout(r, j.gap_ms));
        now = await tpCount(j, list);
        log("tp resync", "- check", (i + 1) + " of " + j.tries + ": still missing", now.missing);
      }
      out.after = now;
    } else if (out.before.missing) {
      out.after = out.before; out.cursor_set_to = "left alone: more missing than this job was written for";
    } else out.after = out.before;
    out.summary = (j.label || "Team Pulse since 1 PM IST") + ": Gmail " + out.before.gmail + ", stored " + out.before.in_db + ", missing " +
      out.before.missing + " -> after re-sync missing " + out.after.missing + "; cursor was " + out.cursor_hours_behind +
      " h behind; stored mail by folder: " + out.where.map((w) => w.folder + "/" + w.status + (w.ignored ? "/ignored" : "") + " " + w.mails).join(", ");
    await put(pool, rep, out);
    await put(pool, mark, { at: new Date().toISOString(), summary: out.summary, report_key: rep, undo_key: undo });
    log("tp resync", "- done:", out.summary);
  } catch (e) {
    out.error = String(e.message || e).slice(0, 300);
    await put(pool, rep, out);
    await put(pool, mark, { at: new Date().toISOString(), summary: "FAILED: " + out.error, report_key: rep });
    log("tp resync FAILED:", out.error);
  }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => tpResyncJob(TPRESYNC).catch((e) => log("one-time job", TPRESYNC.id, "error:", e.message)), 45000);
/* __designerresync 15 Dec 2026: Jai Mala - re-read designer@ from Gmail since 14 Dec 00:00 IST (same job as the Team Pulse re-sync). */
const DESRESYNC = { id: "designer-resync-2026-12-15", box: "designer@rugscreation.com", since: Date.parse("2026-12-13T18:30:00Z"),
  tries: 10, gap_ms: 120000, max_rewind: 5000, label: "designer@ since 14 Dec 00:00 IST", note: "re-reading designer@ from 14 Dec 00:00 IST" };
if (process.env.ONETIME_OFF !== "1") setTimeout(() => tpResyncJob(DESRESYNC).catch((e) => log("one-time job", DESRESYNC.id, "error:", e.message)), 75000);
/* __tpresync:end */

/* ---- 12 Dec 2026: Team Pulse mail count for today   __tpcount:start ------------------
   Report only, nothing is changed. Asked by the user: how many mails came in today for
   Shubham and for Ashish in Team Pulse. Counts incoming mail (direction 'in') in teampulse@
   since 00:00 IST 12 Dec, per conversation owner, also split before / after 1 PM IST.
   Runs 25 minutes after start so the 1 PM re-sync above has finished. Admin -> Server -> jobs. */
const TPCOUNT = { id: "teampulse-count-2026-12-12", box: "teampulse@rugscreation.com",
  day: "2026-12-11T18:30:00Z", one: "2026-12-12T07:30:00Z" };
async function tpCountJob(j) {
  const mark = "report_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  try {
    const rows = (await pool.query(
      `select coalesce(u.name, 'nobody (not given out)') owner,
              count(*)::int mails,
              count(*) filter (where m.sent_at < $3)::int before_1pm,
              count(*) filter (where m.sent_at >= $3)::int after_1pm,
              count(distinct m.gmail_thread_id)::int conversations,
              max(m.sent_at) newest
         from public.rm_messages m
         left join public.rm_threads t on t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id
         left join public.rm_users u on u.id = t.owner_id
        where m.mailbox = $1 and m.sent_at >= $2 and m.direction = 'in'
        group by 1 order by mails desc limit 30`, [j.box, j.day, j.one])).rows;
    const out_ = (await pool.query(
      "select count(*)::int n from public.rm_messages where mailbox = $1 and sent_at >= $2 and direction = 'out'", [j.box, j.day])).rows[0].n;
    const total = rows.reduce((a, r) => a + r.mails, 0);
    const ist = (d) => d ? new Date(new Date(d).getTime() + 19800000).toISOString().slice(11, 16) : "-";
    const summary = "Team Pulse today: " + total + " mails in, " + out_ + " sent. " +
      rows.map((r) => r.owner + " " + r.mails + " (" + r.before_1pm + " before 1 PM, " + r.after_1pm + " after, last " + ist(r.newest) + ")").join("; ");
    await put(pool, mark, { at: new Date().toISOString(), summary: summary, per_owner: rows, sent: out_, total_in: total });
    log("tp count -", summary);
  } catch (e) { log("tp count FAILED:", e.message); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => tpCountJob(TPCOUNT).catch((e) => log("one-time job", TPCOUNT.id, "error:", e.message)), 25 * 60000);
/* __tpcount:end */

/* ---- 14 Dec 2026: Team Pulse "mail is not coming" - where did each mail go?   __tptrace:start ----
   Report only, nothing is changed. For every Team Pulse mailbox, the last 7 days:
   Gmail vs the database (missing ones with sender / subject / date), where the stored incoming
   mail sits per owner and folder, single mails deleted (hidden_msgs), who moved conversations
   out of the Inbox (rm_activity), incoming mail now in Deleted / Junk / Archive, and which
   addresses the mail was delivered to. Admin -> Server -> jobs, key report_<id>. */
const TPTRACE = { id: "teampulse-trace-2026-12-14", days: 7 };
async function tpTraceJob(j) {
  const mark = "job_" + j.id, rep = "report_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  await put(pool, mark, { at: new Date().toISOString(), summary: "started" });
  const since = new Date(Date.now() - j.days * 864e5).toISOString();
  const out = { at: new Date().toISOString(), since, boxes: {} };
  const q = async (sql, args) => (await pool.query(sql, args)).rows;
  try {
    const ds = await q("select id, name, mailbox from public.rm_departments where name ilike '%pulse%' or mailbox ilike 'teampulse%'");
    out.team = ds.map((d) => ({ id: d.id, name: d.name, mailbox: d.mailbox }));
    const hid = ((await q("select value from public.rm_settings where key = 'hidden_msgs'"))[0] || {}).value || {};
    const sums = [];
    for (const d of ds) {
      const box = d.mailbox; if (!box) continue;
      const r = {};
      try {
        const tok = await reconToken(box);
        const list = await tpList(tok, Math.floor(Date.parse(since) / 1000));
        const c = await tpCount({ box }, list);
        r.gmail = c.gmail; r.in_db = c.in_db; r.missing = c.missing; r.missing_detail = [];
        for (const id of c.samples.slice(0, 10)) {
          try {
            const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/" + id + "?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date", { headers: { authorization: "Bearer " + tok } });
            const m = await res.json(); const H = (n) => String((((m.payload || {}).headers || []).find((h) => h.name === n) || {}).value || "");
            r.missing_detail.push({ id, from: H("From").slice(0, 80), subject: H("Subject").slice(0, 100), date: H("Date"), labels: (m.labelIds || []).join(",") });
          } catch (e) { r.missing_detail.push({ id, error: String(e.message).slice(0, 80) }); }
        }
      } catch (e) { r.gmail_error = String(e.message || e).slice(0, 200); }
      r.by_owner_folder = await q(`select coalesce(u.name, 'nobody (not given out)') owner, coalesce(t.folder, 'inbox') folder, coalesce(t.status, 'new') status, count(*)::int mails
          from public.rm_messages m left join public.rm_threads t on t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id
          left join public.rm_users u on u.id = t.owner_id
         where m.mailbox = $1 and m.sent_at >= $2 and m.direction = 'in' group by 1, 2, 3 order by 4 desc limit 60`, [box, since]);
      const hk = Object.keys(hid).filter((k) => k.startsWith(String(box).toLowerCase() + "|")).map((k) => k.split("|")[1]);
      r.single_deleted_total = hk.length;
      r.single_deleted_7d = hk.length ? (await q("select count(*)::int n from public.rm_messages where mailbox = $1 and gmail_id = any($2::text[]) and sent_at >= $3", [box, hk, since]))[0].n : 0;
      r.moves = await q(`select coalesce(u.name, a.user_id, 'server / rule') who, a.kind, left(a.text, 60) what, count(*)::int n
          from public.rm_activity a left join public.rm_users u on u.id = a.user_id
         where a.mailbox = $1 and a.at >= $2 and (a.text ilike '%delet%' or a.text ilike '%archiv%' or a.text ilike '%junk%' or a.text ilike '%moved%' or a.text ilike '%folder%' or a.text ilike '%ignor%')
         group by 1, 2, 3 order by 4 desc limit 40`, [box, since]);
      r.out_of_inbox = await q(`select m.sent_at, m.from_email, left(m.subject, 80) subject, t.folder, t.status, u.name owner
          from public.rm_messages m join public.rm_threads t on t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id
          left join public.rm_users u on u.id = t.owner_id
         where m.mailbox = $1 and m.sent_at >= $2 and m.direction = 'in' and t.folder in ('deleted', 'junk', 'purged', 'archive')
         order by m.sent_at desc limit 25`, [box, since]);
      r.out_of_inbox_count = (await q(`select count(*)::int n from public.rm_messages m join public.rm_threads t on t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id
         where m.mailbox = $1 and m.sent_at >= $2 and m.direction = 'in' and t.folder in ('deleted', 'junk', 'purged', 'archive')`, [box, since]))[0].n;
      r.delivered_to = await q(`select lower(coalesce(delivered_to, '')) addr, count(*)::int n from public.rm_messages
         where mailbox = $1 and sent_at >= $2 and direction = 'in' group by 1 order by 2 desc limit 15`, [box, since]);
      r.no_conversation_row = (await q(`select count(*)::int n from public.rm_messages m where m.mailbox = $1 and m.sent_at >= $2
          and not exists (select 1 from public.rm_threads t where t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id)`, [box, since]))[0].n;
      r.mailbox_row = (await q("select status, note, last_sync, cursor_s from public.rm_mailboxes where mailbox = $1", [box]))[0] || null;
      out.boxes[box] = r;
      sums.push(box + ": Gmail " + (r.gmail ?? "?") + ", stored " + (r.in_db ?? "?") + ", MISSING " + (r.missing ?? "?") +
        ", incoming now in Deleted/Junk/Archive " + r.out_of_inbox_count + ", single mails deleted " + r.single_deleted_7d +
        ", no conversation row " + r.no_conversation_row + (r.gmail_error ? ", Gmail error: " + r.gmail_error : ""));
    }
    out.summary = "Team Pulse last " + j.days + " days - " + (sums.join(" | ") || "no Team Pulse mailbox found");
    await put(pool, rep, out);
    await put(pool, mark, { at: new Date().toISOString(), summary: out.summary, report_key: rep });
    log("tp trace -", out.summary);
  } catch (e) {
    out.error = String(e.message || e).slice(0, 300);
    await put(pool, rep, out);
    await put(pool, mark, { at: new Date().toISOString(), summary: "FAILED: " + out.error, report_key: rep });
    log("tp trace FAILED:", out.error);
  }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => tpTraceJob(TPTRACE).catch((e) => log("one-time job", TPTRACE.id, "error:", e.message)), 3 * 60000);
/* __contactsexport 15 Dec 2026: every outside sender across all mailboxes -> Workspace table rm_contacts_export. Read only here. */
const CTEXPORT = { id: "contacts-export-2026-12-15" };
let CT_NONCE = null;   /* __contactsexport: the nonce of the batch being handed over right now */
const CT_SQL = `select lower(m.from_email) email,
    (array_agg(m.from_name order by m.sent_at desc) filter (where coalesce(m.from_name,'') <> ''))[1] as name,
    split_part(lower(m.from_email), '@', 2) domain, count(*)::int mails, min(m.sent_at) first_at, max(m.sent_at) last_at,
    string_agg(distinct lower(m.mailbox), ', ') mailboxes, string_agg(distinct u.name, ', ') owners,
    bool_or(lower(m.from_email) ~ '(no-?reply|mailer-daemon|postmaster|bounce|notification|newsletter|alerts?@|news@|marketing@|info@.*(linkedin|facebook|google))') automatic
  from public.rm_messages m
  left join public.rm_threads t on t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id
  left join public.rm_users u on u.id = t.owner_id
  where m.direction = 'in' and m.from_email like '%@%' and lower(m.from_email) not like '%@rugscreation.com'
  group by 1`;
async function contactsExportJob(j) {
  const mark = "job_" + j.id;
  const prev = (await pool.query("select value->>'summary' s from public.rm_settings where key = $1", [mark])).rows[0];
  if (prev && !/^FAILED/.test(String(prev.s || ""))) return;   /* a failed run tries again after the next restart */
  await put(pool, mark, { at: new Date().toISOString(), summary: "started" });
  try {
    const rows = (await pool.query(CT_SQL)).rows;
    /* no Workspace key in .env: hand the list to the function rm-contacts-in. No secret is shared - each batch carries a random
       nonce and the function asks THIS server (action ctNonce) whether it issued it. */
    const viaFn = !(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
    const url = viaFn ? "https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/rm-contacts-in" : process.env.SUPABASE_URL.replace(/[/]+$/, "") + "/rest/v1/rm_contacts_export";
    const hd = viaFn ? { "content-type": "application/json" } : { "content-type": "application/json", apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY, prefer: "resolution=merge-duplicates,return=minimal" };
    let sent = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const part = rows.slice(i, i + 500).map((r) => ({ ...r, name: r.name ? String(r.name).slice(0, 200) : null, exported_at: new Date().toISOString() }));
      if (viaFn) CT_NONCE = { n: crypto.randomBytes(16).toString("hex"), until: Date.now() + 120000 };
      const r = await fetch(url, { method: "POST", headers: hd, body: JSON.stringify(viaFn ? { nonce: CT_NONCE.n, rows: part } : part) });
      if (!r.ok) throw new Error("Workspace upload " + r.status + " " + (await r.text()).slice(0, 200));
      sent += part.length;
    }
    const summary = "contacts export: " + rows.length + " outside senders across all mailboxes, " + sent + " copied to Workspace table rm_contacts_export";
    await put(pool, mark, { at: new Date().toISOString(), summary });
    log("one-time job", j.id, "-", summary);
  } catch (e) { await put(pool, mark, { at: new Date().toISOString(), summary: "FAILED: " + String(e.message || e).slice(0, 300) }); log("contacts export FAILED:", e.message); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => contactsExportJob(CTEXPORT).catch((e) => log("one-time job", CTEXPORT.id, "error:", e.message)), 120000);
/* __designernoauto 15 Dec 2026: Team Designing is manager-first again - no automatic assigning, Jai Mala hands mail out. */
const DESNOAUTO = { id: "designer-noauto-2026-12-15", box: "designer@rugscreation.com" };
async function desNoAutoJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  try {
    const cur = (await pool.query("select value from public.rm_settings where key = 'mgr_first_boxes'")).rows[0];
    const was = cur && Array.isArray(cur.value) ? cur.value : [];
    await put(pool, undo, { at: new Date().toISOString(), was, note: "to put it back: update rm_settings set value = <was> where key = 'mgr_first_boxes'" });
    const now = was.map((x) => String(x).toLowerCase()).includes(j.box) ? was : [...was, j.box];
    await put(pool, "mgr_first_boxes", now);
    const summary = "Team Designing (" + j.box + ") is manager-first: automatic assigning is off for it, the manager hands mail out. List now " + JSON.stringify(now);
    await put(pool, mark, { at: new Date().toISOString(), summary, undo_key: undo });
    log("one-time job", j.id, "-", summary);
  } catch (e) { log("one-time job", j.id, "FAILED, nothing was changed:", e.message); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => desNoAutoJob(DESNOAUTO).catch((e) => log("one-time job", DESNOAUTO.id, "error:", e.message)), 60000);
/* __tptrace:end */

/* ---- 25 Nov 2026: what the Server page reads   __srvview:start ----------------------
   Read-only, and only for somebody signed in to Rugs Email as role Admin: it is checked with
   the session token the app already holds, hashed the same way rugs-mail hashes it (sha256).
   Nothing in here can change anything - it only reports. */
const SRV_CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, x-client-info, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS" };
const ver = () => { try { return myVer() || "(none)"; } catch { return "?"; } };
let healthReady = 0;
async function healthTable() {
  if (Date.now() - healthReady < 86400000) return;
  await pool.query(`create table if not exists public.rm_pc_health (id bigserial primary key, user_id text not null, pc text not null,
    at timestamptz not null default now(), data jsonb not null default '{}'::jsonb)`);
  await pool.query("create index if not exists rm_pc_health_user_pc_at on public.rm_pc_health (user_id, pc, at desc)");
  await pool.query("delete from public.rm_pc_health where at < now() - interval '14 days'");
  healthReady = Date.now();
}
/* __idle11 helpers: last_seen_at is written at most every 10 min per session; any database problem lets the call through. */
const IDLE_DAYS = Math.max(1, Number(process.env.IDLE_DAYS) || 7);
const IDLE_SEEN = new Map(); let idleCol = null;
async function idleOut(token) {
  if (process.env.IDLE_SIGNOUT_OFF === "1") return false;
  try {
    const th = crypto.createHash("sha256").update(String(token)).digest("hex"), now = Date.now();
    if (now - (IDLE_SEEN.get(th) || 0) < 600000) return false;
    if (idleCol === null) { await pool.query("alter table public.rm_sessions add column if not exists last_seen_at timestamptz"); idleCol = true; }
    const u = await pool.query("update public.rm_sessions set last_seen_at = now() where token_hash = $1 and coalesce(last_seen_at, now()) >= now() - make_interval(days => $2) returning 1", [th, IDLE_DAYS]);
    if (u.rowCount) { if (IDLE_SEEN.size > 5000) IDLE_SEEN.clear(); IDLE_SEEN.set(th, now); return false; }
    const d = await pool.query("delete from public.rm_sessions where token_hash = $1 and last_seen_at < now() - make_interval(days => $2) returning 1", [th, IDLE_DAYS]);
    return d.rowCount > 0;
  } catch (e) { log("idle sign-out check skipped:", e.message); return false; }
}
/* __otp14 helpers. Any WhatsApp or database problem lets people in (logged), so a Meta outage never stops mail. */
const OTP_ACTIONS = new Set(["otpSend", "otpVerify", "otpStart", "otpLogin", "otpAdmin"]);
const OTP_OK = new Map(), OTP_PHONE = new Map(); let otpReady = false, otpSet = { at: 0, on: true };
const otpDay = (ms = Date.now()) => new Date(ms + 8.5 * 3600e3).toISOString().slice(0, 10);   /* IST +5:30, plus 3 h: a new day starts at 9 PM IST */
const otpHash = (login, code) => crypto.createHash("sha256").update(String(login) + "|" + String(code)).digest("hex");
const otpErr = (status, error, extra) => ({ status, body: { ok: false, error, ...(extra || {}) } });
function otpLogin(x) { let l = String(x || "").trim().toLowerCase().slice(0, 200); if (l && !l.includes("@")) l += "@rugscreation.com"; return l; }
async function otpTables() {
  if (otpReady) return;
  await pool.query("alter table public.rm_sessions add column if not exists otp_key text");
  await pool.query("create table if not exists public.rm_login_otp (login text primary key, code_hash text, expires_at timestamptz, tries int not null default 0, sends jsonb not null default '[]'::jsonb)");
  otpReady = true;
}
async function otpOn() {
  if (process.env.LOGIN_OTP_OFF === "1" || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;
  if (Date.now() - otpSet.at > 60000) {
    try { const v = (await pool.query("select value from public.rm_settings where key = 'login_otp'")).rows[0]; otpSet = { at: Date.now(), on: !(v && v.value && v.value.on === false) }; }
    catch (e) { log("login code setting not read:", e.message); otpSet = { at: Date.now(), on: false }; }
  }
  return otpSet.on;
}
async function otpWa(action, body) {
  try {
    const r = await fetch(process.env.SUPABASE_URL.replace(/[/]+$/, "") + "/functions/v1/rm-login-otp", { method: "POST", signal: AbortSignal.timeout(12000),
      headers: { "content-type": "application/json", authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY }, body: JSON.stringify({ action, ...body }) });
    return await r.json();
  } catch (e) { log("WhatsApp code service not reached:", e.message); return null; }
}
async function otpPhone(login, fresh) {
  const c = OTP_PHONE.get(login); if (c && (c.v || !fresh) && Date.now() - c.at < (c.v ? 3600e3 : 300e3)) return c.v;
  const j = await otpWa("has", { login }); const v = j && j.ok ? { has: !!j.has, last4: String(j.last4 || "") } : null;
  if (OTP_PHONE.size > 2000) OTP_PHONE.clear(); OTP_PHONE.set(login, { at: Date.now(), v }); return v;
}
async function otpGate(token) {
  try {
    if (!await otpOn()) return null;
    const th = crypto.createHash("sha256").update(String(token)).digest("hex"), day = otpDay();
    if (OTP_OK.get(th) === day) return null;
    await otpTables();
    const r = (await pool.query("select s.otp_key, s.switched_by, u.login from public.rm_sessions s join public.rm_users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()", [th])).rows[0];
    if (!r) return null;   /* no session: the mail server itself answers "sign in again" */
    const ok = () => { if (OTP_OK.size > 5000) OTP_OK.clear(); OTP_OK.set(th, day); return null; };
    if (r.switched_by || r.otp_key === day) return ok();
    const ph = await otpPhone(String(r.login || "").toLowerCase());
    if (!ph) return null;          /* service down: let the call through, ask again later */
    if (!ph.has) return ok();      /* no WhatsApp number saved for this person: not asked */
    return { last4: ph.last4 };
  } catch (e) { log("login code check skipped:", e.message); return null; }
}
async function otpSendCode(login) {
  await otpTables();
  const row = (await pool.query("select sends from public.rm_login_otp where login = $1", [login])).rows[0], now = Date.now();
  const sends = (row && Array.isArray(row.sends) ? row.sends : []).filter((t) => now - t < 3600e3);
  if (sends.length && now - sends[sends.length - 1] < 45000) return otpErr(429, "A code was sent less than a minute ago. Look in WhatsApp, or wait a minute and ask again.");
  if (sends.length >= 6) return otpErr(429, "Too many codes asked this hour. Wait a while, or sign in with your password.");
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
  const w = await otpWa("send", { login, code });
  if (!w || !w.ok) { log("login code not sent for", login, "-", (w && w.error) || "no answer"); return otpErr(502, "WhatsApp did not send the code. Try again in a minute, or sign in with your password."); }
  sends.push(now);
  await pool.query(`insert into public.rm_login_otp (login, code_hash, expires_at, tries, sends) values ($1, $2, now() + interval '5 minutes', 0, $3::jsonb)
    on conflict (login) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0, sends = excluded.sends`, [login, otpHash(login, code), JSON.stringify(sends)]);
  return { status: 200, body: { ok: true, last4: String(w.last4 || "") } };
}
async function otpCheck(login, code) {
  await otpTables();
  const r = (await pool.query("select code_hash, expires_at, tries from public.rm_login_otp where login = $1", [login])).rows[0];
  if (!r || !r.code_hash) return otpErr(400, "Ask for a code first.");
  if (new Date(r.expires_at).getTime() < Date.now()) return otpErr(400, "This code has expired. Ask for a new one.");
  if (r.tries >= 5) return otpErr(400, "Too many wrong codes. Ask for a new one.");
  if (otpHash(login, String(code || "").replace(/\D/g, "")) !== r.code_hash) {
    await pool.query("update public.rm_login_otp set tries = tries + 1 where login = $1", [login]);
    return otpErr(400, "Wrong code. Check the latest WhatsApp message from Rugs Zone.");
  }
  await pool.query("update public.rm_login_otp set code_hash = null, tries = 0 where login = $1", [login]);
  return null;
}
async function otpAction(pj, rq) {
  try {
    const a = pj.action;
    if (a === "otpAdmin") {
      const me = await adminOf(pj.token);
      if (!me) return otpErr(403, "Only the Rugs Email admin can do this");
      if (typeof pj.on === "boolean") {
        await pool.query("insert into public.rm_settings (key, value) values ('login_otp', $1::jsonb) on conflict (key) do update set value = excluded.value", [JSON.stringify({ on: pj.on, by: me.name, at: new Date().toISOString() })]);
        otpSet = { at: 0, on: true }; OTP_OK.clear(); log("admin: daily WhatsApp code", pj.on ? "ON" : "OFF", "by", me.name);
      }
      if (pj.forLogin) {   /* backup: the admin reads a one-time code to somebody whose WhatsApp is not working */
        const login = otpLogin(pj.forLogin); await otpTables();
        const u = (await pool.query("select id from public.rm_users where lower(login) = $1 and active", [login])).rows[0];
        if (!u) return otpErr(404, "No active user with that ID");
        const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
        await pool.query(`insert into public.rm_login_otp (login, code_hash, expires_at, tries) values ($1, $2, now() + interval '15 minutes', 0)
          on conflict (login) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0`, [login, otpHash(login, code)]);
        log("admin: one-time sign-in code made for", login, "by", me.name);
        return { status: 200, body: { ok: true, code, minutes: 15 } };
      }
      return { status: 200, body: { ok: true, on: await otpOn(), day: otpDay() } };
    }
    if (a === "otpSend" || a === "otpVerify") {
      if (!pj.token) return otpErr(400, "Please sign in again");
      await otpTables();
      const th = crypto.createHash("sha256").update(String(pj.token)).digest("hex");
      const r = (await pool.query("select u.login from public.rm_sessions s join public.rm_users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now() and u.active", [th])).rows[0];
      if (!r) return otpErr(401, "Your session ended. Please sign in again.");
      const login = String(r.login).toLowerCase();
      if (a === "otpSend") return await otpSendCode(login);
      const bad = await otpCheck(login, pj.code); if (bad) return bad;
      await pool.query("update public.rm_sessions set otp_key = $2 where token_hash = $1", [th, otpDay()]);
      OTP_OK.set(th, otpDay()); log("login code ok:", login);
      return { status: 200, body: { ok: true } };
    }
    /* otpStart / otpLogin: sign in with the email address and a WhatsApp code, no password */
    const ip = clientIp(rq);
    if (ipBlocked(ip)) return otpErr(429, "Too many wrong tries from this network. Wait 15 minutes, or ask the admin.");
    if (!await otpOn()) return otpErr(400, "Sign-in by WhatsApp code is switched off. Type your password.");
    const login = otpLogin(pj.login);
    if (!login) return otpErr(400, "Enter your email address");
    await otpTables();
    const u = (await pool.query("select id from public.rm_users where lower(login) = $1 and active", [login])).rows[0];
    const ph = u ? await otpPhone(login, true) : null;
    if (a === "otpStart") {
      if (!u || !ph || !ph.has) { ipFail(ip); return otpErr(400, "No WhatsApp number is saved for this ID. Type your password, or ask the admin."); }
      return await otpSendCode(login);
    }
    if (!u) { ipFail(ip); return otpErr(400, "Wrong code. Check the latest WhatsApp message from Rugs Zone."); }
    const bad = await otpCheck(login, pj.code); if (bad) { ipFail(ip); return bad; }
    const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
    const th = crypto.createHash("sha256").update(token).digest("hex");
    await pool.query("insert into public.rm_sessions (token_hash, user_id, otp_key) values ($1, $2, $3)", [th, u.id, otpDay()]);
    OTP_OK.set(th, otpDay()); log("signed in with WhatsApp code:", login);
    const br = await H.main(new Request("http://localhost/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "boot", token }) }));
    const bj = await br.json().catch(() => ({}));
    if (br.status >= 400) return { status: br.status, body: bj };
    return { status: 200, body: { token, ...bj } };
  } catch (e) { const id = crypto.randomBytes(3).toString("hex"); log("CRASHED [" + id + "]", pj.action, "->", String(e.message || e)); return otpErr(500, "The sign-in code did not work (ref " + id + "). Type your password, or try again."); }
}
async function sessionUser(token) {
  if (!token) return null;
  const h = crypto.createHash("sha256").update(String(token)).digest("hex");
  const r = await pool.query(`select u.id, u.name, u.role, s.switched_by from public.rm_sessions s join public.rm_users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now() and u.active`, [h]);
  return r.rows[0] || null;
}
let readsReady = false;
async function readsTable() {
  if (readsReady) return;
  await pool.query(`create table if not exists public.rm_reads (user_id text not null, mailbox text not null, tid text not null,
    at timestamptz not null default now(), u boolean not null default false, primary key (user_id, mailbox, tid))`);
  await pool.query("create index if not exists rm_reads_user_at on public.rm_reads (user_id, at)");
  readsReady = true;
}
async function adminOf(token) {
  if (!token) return null;
  const h = crypto.createHash("sha256").update(String(token)).digest("hex");
  const r = await pool.query(`select u.id, u.name, u.role from public.rm_sessions s
       join public.rm_users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now() and u.active`, [h]);
  const u = r.rows[0];
  return u && u.role === "Admin" ? u : null;
}
/* the log file the runner writes (run-service.bat). It holds the history across restarts,
   so it is preferred over what this run happens to remember. */
function logFileTail(n) {
  try {
    const full = path.join(here, "server-log.txt"), st = fs.statSync(full);
    const want = Math.min(st.size, 400000);
    const fd = fs.openSync(full, "r"), buf = Buffer.alloc(want);
    fs.readSync(fd, buf, 0, want, st.size - want); fs.closeSync(fd);
    let lines = buf.toString("utf8").split(/\r?\n/).filter((x) => x.trim());
    if (st.size > want && lines.length) lines = lines.slice(1);   // a half line at the start
    return { from: "server-log.txt", size_kb: Math.round(st.size / 1024),
      lines: lines.slice(-n).map((x) => cut(scrub(x))) };
  } catch { return null; }
}
async function serverStatus(p) {
  const me = await adminOf(p.token);
  if (!me) return { status: 403, body: { error: "Only a Rugs Email admin can open the Server page." } };
  const n = Math.max(20, Math.min(Number(p.lines) || 200, 900));
  const out = {
    ok: true, asked_by: me.name, version: ver(), node: process.version, host: os.hostname(),
    started_at: new Date(BOOT_AT).toISOString(), up_seconds: Math.round((Date.now() - BOOT_AT) / 1000),
    memory_mb: Math.round(process.memoryUsage().rss / 1048576), functions: Object.keys(H),
    timers: process.env.DISABLE_TIMERS === "1" ? "off" : "on",
    self_update: process.env.UPDATE_OFF === "1" ? "off" : "on",
    update_from: UPD_BASE, update_every_min: Number(process.env.UPDATE_EVERY || 10), now: Date.now()
  };
  try { const j = JSON.parse(process.env.RUGS_SA_JSON || "{}"); out.gmail_key = j.client_email ? "loaded (" + j.client_email + ")" : "MISSING"; } catch { out.gmail_key = "INVALID"; }
  try {
    const r = await pool.query(`select (select count(*) from public.rm_messages)::int messages,
      (select count(*) from public.rm_threads)::int threads,
      (select count(*) from public.rm_users)::int users,
      (select count(*) from public.rm_users where active)::int active_users,
      (select count(*) from public.rm_mailboxes)::int mailboxes,
      (select count(*) from public.rm_sessions where expires_at > now())::int sessions,
      (select count(*) from public.rm_scheduled where status = 'waiting')::int waiting_mail,
      pg_size_pretty(pg_database_size(current_database())) db_size`);
    out.db = { ok: true, ...r.rows[0] };
  } catch (e) { out.db = { ok: false, error: e.message }; }
  try { out.boxes = (await pool.query("select mailbox, status, note, last_sync from public.rm_mailboxes order by mailbox")).rows; } catch {}
  /* __gapcheck: the missing-mail check's last result (without its internal id lists) */
  try {
    const g = (await pool.query("select value, updated_at from public.rm_settings where key = 'gap_check'")).rows[0];
    if (g && g.value) {
      const bx = {};
      for (const [b, r] of Object.entries(g.value.boxes || {})) { const { pending, tries, fixed_ids, ...keep } = r || {};   /* __onegap */ bx[b] = keep; }
      out.gap = { at: g.updated_at, hours: g.value.hours, every_min: g.value.every_min, behind: g.value.behind || [], boxes: bx,
        off: process.env.GAPCHECK_OFF === "1" || process.env.DISABLE_TIMERS === "1" };
    } else out.gap = { at: null, off: process.env.GAPCHECK_OFF === "1" || process.env.DISABLE_TIMERS === "1", boxes: {} };
  } catch {}
  try {
    out.jobs = (await pool.query("select key, value, updated_at from public.rm_settings where key like 'job=_%' escape '=' or key like 'report=_%' escape '=' order by updated_at desc")).rows
      .map((r) => ({ id: String(r.key).replace(/^(job|report)_/, ""), kind: String(r.key).split("_")[0],
        at: r.updated_at, summary: scrub(String((r.value && (r.value.summary || r.value.note)) || "")).slice(0, 300) }));
  } catch {}
  /* __jobdetail:start 28 Nov 2026: one job's own report, in full, for the admin who asks.
     Read only - it selects three rm_settings rows by key and returns them as they are. */
  if (p.job) {
    const id = String(p.job).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
    try {
      const r = await pool.query(
        "select key, value, updated_at from public.rm_settings where key = any($1::text[])",
        [["job_" + id, "report_" + id, "undo_" + id]]);
      out.job = { id: id, rows: r.rows.map((x) => ({ key: x.key, at: x.updated_at, value: x.value })) };
    } catch (e) { out.job = { id: id, error: String(e.message || e).slice(0, 200) }; }
  }
  /* __jobdetail:end */
  /* __findconv:start 26 Nov 2026: look a conversation up in the live database */
  if (p.look && String(p.look).trim().length >= 3) {
    const q = String(p.look).trim().slice(0, 120);
    try {
      const r = await pool.query(
        `select t.mailbox, t.gmail_thread_id, left(t.subject,90) subject, coalesce(t.folder,'inbox') folder,
                coalesce(t.status,'new') status, t.owner_id, t.unread, t.msg_count, t.last_msg_at,
                t.counterpart_email, (select u.name from public.rm_users u where u.id = t.owner_id) owner_name
           from public.rm_threads t
          where t.subject ilike '%' || $1 || '%'
             or t.gmail_thread_id = $1
             or t.counterpart_email ilike '%' || $1 || '%'
             or exists (select 1 from public.rm_messages m
                         where m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id
                           and (m.gmail_id = $1 or lower(m.from_email) = lower($1)))
          order by t.last_msg_at desc limit 25`, [q]);
      out.found = r.rows;
      out.found_for = q;
    } catch (e) { out.found = []; out.found_error = String(e.message || e).slice(0, 160); }
  }
  /* __findconv:end */
  const f = logFileTail(n);
  out.log = f ? f.lines : LOGBUF.slice(-n);
  out.log_source = f ? f.from + " (" + f.size_kb + " KB, the whole history)" : "this run only - there is no log file on this PC";
  if (p.find) { const q = String(p.find).toLowerCase(); out.log = out.log.filter((x) => x.toLowerCase().includes(q)); }
  return { status: 200, body: out };
}
/* __srvview:end */

/* ---- 12 Dec 2026: Admin -> Server -> "Fix it yourself"   __selffix:start --------------------
   Small, safe repairs the admin can press without waiting for Claude. Only a signed-in Admin on
   their OWN ID (not a Switch ID session). Every press is written to the log. Nothing here deletes
   mail, changes a rule or touches Gmail - it only starts work the server already does on its own,
   or ends sign-ins.  pageFlags is what every open app asks (every 2 min) to learn about a press. */
let fixRun = {};
async function setGet(key) { const r = (await pool.query("select value from public.rm_settings where key = $1", [key])).rows[0]; return r && r.value && typeof r.value === "object" ? r.value : {}; }
async function setPut(key, v) { await pool.query("insert into public.rm_settings (key, value, updated_at) values ($1, $2::jsonb, now()) on conflict (key) do update set value = excluded.value, updated_at = now()", [key, JSON.stringify(v)]); }
async function pageFlags(p) {
  const me = await sessionUser(p.token);
  if (!me) return { status: 401, body: { error: "Please sign in again" } };
  const pf = await setGet("page_flags");
  /* __reloaduser 16 Dec 2026: "Refresh this person" - their own reload time is sent as reload_at, so pages already open (old builds too) reload */
  const ru = Number((pf.reload_user || {})[me.id]) || 0;
  return { status: 200, body: { ok: true, now: Date.now(), reload_at: Math.max(Number(pf.reload_at) || 0, ru), reload_me: ru, signout_at: Number((pf.signout || {})[me.id]) || 0 } };
}
function bgRun(kind, fn) {
  if (fixRun[kind] && Date.now() - fixRun[kind] < 300000) return false;
  fixRun[kind] = Date.now();
  Promise.resolve().then(fn).catch((e) => log("admin fix", kind, "error:", e.message)).finally(() => { delete fixRun[kind]; });
  return true;
}
function backupInfo() {
  const out = { last: [], files: [] };
  try { out.last = fs.readFileSync(path.join(here, "backup-log.txt"), "utf8").split(/\r?\n/).filter((x) => x.trim()).slice(-6).map((x) => cut(scrub(x))); } catch {}
  for (const d of ["E:\\rugsmail-backups", "D:\\rugsmail-backups"]) {
    try { out.files = fs.readdirSync(d).filter((f) => /^rugsmail-.*\.dump$/.test(f)).sort().slice(-3).map((f) => { const s = fs.statSync(path.join(d, f)); return { name: f, mb: Math.round(s.size / 104857.6) / 10, at: s.mtime.toISOString() }; }); out.dir = d; break; } catch {}
  }
  out.copy_dir = process.env.BACKUP_COPY_DIR ? "set" : "not set";
  return out;
}
async function adminFix(p) {
  const me = await sessionUser(p.token);
  if (!me || me.role !== "Admin") return { status: 403, body: { error: "Only the Rugs Email admin can do this" } };
  if (me.switched_by) return { status: 403, body: { error: "Go back to your own ID first" } };
  const kind = String(p.kind || ""), done = (msg, extra) => { log("admin fix:", kind, "by", me.name, "-", msg); return { status: 200, body: { ok: true, msg, ...(extra || {}) } }; };
  const busy = () => ({ status: 409, body: { error: "That is already running - wait a few minutes" } });
  const userOf = async () => {
    const r = (await pool.query("select id, name, login from public.rm_users where id = $1", [String(p.user || "")])).rows[0];
    if (!r) throw Object.assign(new Error("Pick a person first"), { code: 400 });
    return r;
  };
  try {
    if (kind === "gapNow") return bgRun("gap", () => cronCall("gapCheck")) ? done("missing-mail check started - the table below updates in 1-3 minutes") : busy();
    if (kind === "syncNow") return bgRun("sync", () => cronCall("cron")) ? done("fetching new mail for every mailbox now") : busy();
    if (kind === "reloadAll") {
      const pf = await setGet("page_flags"); pf.reload_at = Date.now(); pf.reload_by = me.name; await setPut("page_flags", pf);
      return done("every open Rugs Email refreshes within 2-5 minutes (not while someone is writing a mail)");
    }
    if (kind === "reloadUser") {
      const u = await userOf();
      const pf = await setGet("page_flags"); const ru = pf.reload_user && typeof pf.reload_user === "object" ? pf.reload_user : {};
      for (const k of Object.keys(ru)) if (Date.now() - Number(ru[k]) > 3 * 86400000) delete ru[k];
      ru[u.id] = Date.now(); pf.reload_user = ru; await setPut("page_flags", pf);
      return done(u.name + "'s Rugs Email reloads to the newest version within 2-4 minutes (not while a mail is being written)");
    }
    if (kind === "signOut" || kind === "signOutNow") {
      const u = await userOf();
      if (u.id === me.id) return { status: 400, body: { error: "You cannot sign yourself out from here - use Sign out in your own menu" } };
      const pf = await setGet("page_flags"); const so = pf.signout && typeof pf.signout === "object" ? pf.signout : {};
      for (const k of Object.keys(so)) if (Date.now() - Number(so[k]) > 3 * 86400000) delete so[k];
      so[u.id] = Date.now(); pf.signout = so; await setPut("page_flags", pf);
      /* only the sign-ins that exist NOW are ended - a new sign-in made after the press is kept */
      const had = (await pool.query("select token_hash from public.rm_sessions where user_id = $1", [u.id])).rows.map((x) => x.token_hash);
      const kill = async () => { const r = await pool.query("delete from public.rm_sessions where user_id = $1 and token_hash = any($2::text[])", [u.id, had]); log("admin fix: sessions ended for", u.name, "-", r.rowCount); };
      if (kind === "signOutNow") { await kill(); return done(u.name + " is signed out everywhere now"); }
      setTimeout(() => kill().catch((e) => log("admin fix: sign-out error", e.message)), 600000);
      return done(u.name + " will be signed out within 2 minutes (up to 10 if they are writing a mail) and the mail saved on their PC is cleared; they sign in again with their password");
    }
    if (kind === "unlock") {
      const u = await userOf();
      const r = await pool.query("delete from public.rm_login_attempts where login = lower($1) or login like lower($1) || '|%'", [String(u.login || "")]);
      if (typeof IP_FAILS !== "undefined") IP_FAILS.clear();   /* the in-memory per-address count too */
      return done(r.rowCount ? u.name + " can sign in again (the 15-minute lock is lifted)" : u.name + " was not locked");
    }
    if (kind === "switchLog") {
      /* __sec13 (audit S6): who switched into whom, and mail sent that way - last 30 days, newest first */
      const r = await pool.query("select at, text from public.rm_activity where kind = 'admin' and text like 'Switch ID:%' and at > now() - interval '30 days' order by at desc limit 200");
      return { status: 200, body: { ok: true, msg: r.rows.length ? r.rows.length + " Switch ID entries in the last 30 days" : "Nobody used Switch ID in the last 30 days", switchLog: r.rows } };
    }
    if (kind === "backupInfo") return { status: 200, body: { ok: true, backup: backupInfo() } };
    if (kind === "backupNow") {
      const bf = path.join(here, "backup.mjs");
      if (!fs.existsSync(bf)) return { status: 400, body: { error: "backup.mjs is not on the server" } };
      const ok = bgRun("backup", async () => {
        const { spawn } = await import("node:child_process");
        await new Promise((res) => { const c = spawn(process.execPath, [bf], { cwd: here, stdio: "ignore", windowsHide: true }); c.on("exit", (code) => { log("admin fix: backup finished, code", code); res(); }); c.on("error", (e) => { log("admin fix: backup could not start", e.message); res(); }); });
      });
      return ok ? done("backup started - it takes 1-5 minutes; press Backup status after that") : busy();
    }
    if (kind === "restart") {
      if (process.uptime() < 120) return { status: 409, body: { error: "The server started less than 2 minutes ago - wait a moment" } };
      if (inFlight > 0) return { status: 409, body: { error: "A file is being uploaded right now - try again in a minute" } };
      setTimeout(() => restartWhenIdle("restart button (Admin)"), 1500);
      return done("the mail server restarts now and is back in about 15 seconds");
    }
    return { status: 400, body: { error: "Unknown fix" } };
  } catch (e) { return { status: e.code === 400 ? 400 : 500, body: { error: e.code === 400 ? e.message : "That did not work: " + String(e.message || e).slice(0, 160) } }; }
}
/* __selffix:end */
/* __sec13 helpers (audit S7) */
const IP_FAILS = new Map(), IP_WIN = 15 * 60000, IP_MAX = 40;
const ATT_GONE = new Map();   /* __attgone: attachment answers Gmail said 404 for (6 h) */
function clientIp(rq) {
  const ra = String((rq.socket && rq.socket.remoteAddress) || "").replace(/^::ffff:/, "");
  const cf = String(rq.headers["cf-connecting-ip"] || "").trim();
  /* only the Cloudflare tunnel on this PC (loopback) may name the real address; a PC on the office network cannot fake it */
  return (cf && (ra === "127.0.0.1" || ra === "::1") ? cf : ra).slice(0, 64) || "unknown";
}
function ipFail(ip) {
  const now = Date.now(), a = (IP_FAILS.get(ip) || []).filter((t) => now - t < IP_WIN); a.push(now); IP_FAILS.set(ip, a);
  if (IP_FAILS.size > 5000) for (const [k, v] of IP_FAILS) if (!v.length || now - v[v.length - 1] > IP_WIN) IP_FAILS.delete(k);
  if (a.length === IP_MAX) log("security: one network address typed", IP_MAX, "wrong passwords in 15 min - sign-in from it paused");
}
function ipBlocked(ip) { const now = Date.now(); return (IP_FAILS.get(ip) || []).filter((t) => now - t < IP_WIN).length >= IP_MAX; }

/* ---- 23 Nov 2026: the server keeps itself up to date (no more copying by hand) ---- */
const UPD_BASE = (process.env.UPDATE_BASE || "https://raw.githubusercontent.com/Rugs-Zone/Workspace/main/server/local-server/").replace(/[/]+$/, "") + "/";
const UPD_FILES = ["server.mjs", "sbshim.mjs", "backup.mjs", "rugs-mail.bundle.mjs", "rugs-mail-list.bundle.mjs", "rugs-mail-task.bundle.mjs", "rugs-mail-switch.bundle.mjs", "rugs-mail-cal.bundle.mjs", "rugs-mail-push.bundle.mjs", "mail-watch.mjs"];
const verFile = path.join(here, "version.txt");
const myVer = () => { try { return fs.readFileSync(verFile, "utf8").trim(); } catch { return ""; } };
let UPD_BUSY = 0;   /* __speed10 (Codex #154): one update check at a time; a stuck one is given up after 15 minutes */
async function selfUpdate() {
  if (UPD_BUSY && Date.now() - UPD_BUSY < 900000) return;
  UPD_BUSY = Date.now();
  try { return await selfUpdate1(); } finally { UPD_BUSY = 0; }
}
async function selfUpdate1() {
  const r = await fetch(UPD_BASE + "version.txt", { cache: "no-store" });
  if (!r.ok) return log("update check: the update address answered", r.status);
  const want = (await r.text()).trim();
  const lacking = UPD_FILES.filter((f) => !fs.existsSync(path.join(here, f)));   /* 22 Dec 2026 __updnewfile: a file added by the last release is fetched too */
  if (!want || (want === myVer() && !lacking.length)) return;
  if (lacking.length) log("update: missing on this PC:", lacking.join(", "));
  if (readState().bad === want) return;   /* this version was rolled back before: wait for a newer one */
  log("update available:", myVer() || "(none)", "->", want, "- downloading");
  /* 9 Dec 2026 (audit P0-2): if UPDATE_PUBKEY is set in .env, only a release signed with the matching private key is installed */
  let man = null;
  if (process.env.UPDATE_PUBKEY) {
    try {
      const mr = await fetch(UPD_BASE + "manifest.json", { cache: "no-store" }), sr = await fetch(UPD_BASE + "manifest.sig", { cache: "no-store" });
      if (!mr.ok || !sr.ok) return log("update refused - the release is not signed (manifest answered", mr.status + "/" + sr.status + ") - nothing was changed");
      const mb = Buffer.from(await mr.arrayBuffer()), sg = Buffer.from((await sr.text()).trim(), "base64");
      const pub = crypto.createPublicKey({ key: Buffer.from(process.env.UPDATE_PUBKEY, "base64"), format: "der", type: "spki" });
      if (!crypto.verify(null, mb, pub, sg)) return log("update refused - the signature is NOT valid - nothing was changed");
      man = JSON.parse(mb.toString("utf8"));
      if (man.version !== want) return log("update refused - the signed version", man.version, "is not", want, "- nothing was changed");
    } catch (e) { return log("update refused - signature check failed:", e.message, "- nothing was changed"); }
  } else log("warning: UPDATE_PUBKEY is not set - updates are NOT signature-checked");
  const got = [];
  for (const f of UPD_FILES) {
    const x = await fetch(UPD_BASE + f, { cache: "no-store" });
    if (!x.ok) return log("update stopped -", f, "answered", x.status, "- nothing was changed");
    const txt = await x.text();
    if (txt.length < 2000 || /^\s*</.test(txt)) return log("update stopped -", f, "does not look like code - nothing was changed");
    if (man && crypto.createHash("sha256").update(txt).digest("hex") !== (man.files || {})[f]) return log("update refused -", f, "does not match the signed list - nothing was changed");
    got.push([f, txt]);
  }
  /* 9 Dec 2026 (audit P0-3): every new file must pass `node --check` in a temp folder before anything is swapped in */
  const chk = path.join(os.tmpdir(), "rz-upd-" + process.pid);
  try {
    fs.mkdirSync(chk, { recursive: true });
    const { execFile } = await import("node:child_process");   /* __speed10: async, so mail requests are served while the code is checked */
    for (const [f, txt] of got) {
      const t = path.join(chk, f); fs.writeFileSync(t, txt);
      const c = await new Promise((ok) => execFile(process.execPath, ["--check", t], { encoding: "utf8", timeout: 30000 }, (err, so, se) => ok({ status: err ? (typeof err.code === "number" ? err.code : 1) : 0, stderr: se, error: err })));
      if (c.status !== 0) return log("update stopped -", f, "has a code error, nothing was changed:", String(c.stderr || c.error || "").split("\n").slice(0, 3).join(" | ").slice(0, 300));
    }
  } finally { try { fs.rmSync(chk, { recursive: true, force: true }); } catch {} }
  const names = got.map((x) => x[0]), prevVer = myVer();
  const had = names.filter((f) => fs.existsSync(path.join(here, f)));   /* __rb9: which files must come back */
  for (const f of names) { const p = path.join(here, f); if (fs.existsSync(p)) fs.copyFileSync(p, p + ".bak"); }   /* back up ALL files first */
  /* __speed10 (Codex #150): no file is replaced unless the recovery record is really on disk */
  if (writeState({ phase: "swapping", from: prevVer, to: want, files: names, had }) === false || readState().phase !== "swapping") return log("update stopped - the recovery record could not be saved, nothing was replaced");
  for (const [f, txt] of got) {
    const p = path.join(here, f);
    fs.writeFileSync(p + ".new", txt);
    fs.renameSync(p + ".new", p);
  }
  fs.writeFileSync(verFile, want);
  writeState({ phase: "new", from: prevVer, to: want, files: names, had, starts: [] });
  log("updated to", want, "- restarting when the running work is done");
  return restartWhenIdle("update to " + want);
}
if (process.env.UPDATE_OFF === "1") log("self-update is OFF (UPDATE_OFF=1)");
else {
  log("self-update ON - checking", UPD_BASE);
  setTimeout(() => selfUpdate().catch((e) => log("update error:", e.message)), 20000);
  every(Number(process.env.UPDATE_EVERY || 10) * 60000, () => selfUpdate().catch((e) => log("update error:", e.message)));
}
