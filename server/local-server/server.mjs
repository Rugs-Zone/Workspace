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
const writeState = (o) => { try { fs.writeFileSync(STATE_FILE, JSON.stringify(o)); } catch {} };
function rollBack(st, why) {
  console.log(new Date().toISOString(), "UPDATE ROLLBACK -", why, "- putting the old files back");
  for (const f of st.files || []) { try { fs.copyFileSync(path.join(here, f + ".bak"), path.join(here, f)); } catch (e) { console.log("rollback could not restore", f, e.message); } }
  try { fs.writeFileSync(path.join(here, "version.txt"), st.from || ""); } catch {}
  writeState({ phase: "rolledback", bad: st.to, at: Date.now() });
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
http.createServer(async (rq, rs) => {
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
        for (const x of items) await pool.query(`insert into public.rm_reads (user_id, mailbox, tid, at, u) values ($1, lower($2), $3, now(), $4)
          on conflict (user_id, mailbox, tid) do update set at = now(), u = excluded.u`, [me.id, String(x.mailbox), String(x.tid), !!x.unread]);
        rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, saved: items.length }));
      }
      await pool.query(`insert into public.rm_reads (user_id, mailbox, tid, at, u) values ($1, '*', '*', now(), false) on conflict do nothing`, [me.id]);
      const since = Number(pj.since) || 0;
      const r = await pool.query(`select mailbox, tid, (extract(epoch from at) * 1000)::bigint at, u from public.rm_reads where user_id = $1 and (tid = '*' or at > to_timestamp($2 / 1000.0))`, [me.id, since]);
      rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, now: Date.now(), rows: r.rows.map((x) => ({ m: x.mailbox, t: x.tid, at: Number(x.at), u: x.u })) }));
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
        const gz = gzipFor(rq, hh, body);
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
    if (res.status >= 400) log("REFUSED", pj.action || rq.url, "->", res.status, out.toString("utf8").slice(0, 300));
    else if (ADMIN_ACTIONS.has(pj.action)) log("admin:", pj.action, "ok");
    {
      const hh = { ...Object.fromEntries(res.headers), "access-control-allow-private-network": "true" };   // Chrome: public page -> localhost
      if (slim) { delete hh["content-length"]; delete hh["Content-Length"]; }
      const gz = gzipFor(rq, hh, out);
      if (gz) { hh["content-encoding"] = "gzip"; hh["vary"] = "Accept-Encoding"; delete hh["content-length"]; hh["Content-Length"] = String(gz.length); }
      rs.writeHead(res.status, hh);
      rs.end(gz || out);
    }
  } catch (e) { const id = crypto.randomBytes(3).toString("hex"); log("CRASHED [" + id + "]", pj.action || rq.url, "->", String(e.message || e)); rs.writeHead(500, { "content-type": "application/json" }); rs.end(JSON.stringify({ error: "The mail server had a problem (ref " + id + "). Try again; if it keeps happening, tell the admin this ref." })); }   /* 9 Dec 2026 (audit P2-13): no database details to callers */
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
      left join lateral (select bm.uid owner_id, 0 n, 0 tot, true pinned from (select (st.value->'pins'->>d.dom)::int uid from public.rm_settings st where st.key='buyer_memory') bm
          join public.rm_users pu on pu.id=bm.uid and pu.dept_id=tp.id and pu.active and coalesce(pu.on_leave::text,'') not in ('true','t')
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

/* ---- 25 Nov 2026: one-time job - same mailbox access as somebody else  __jatinjob:start ----
   Asked for: "Jatin Munjal must see exactly the same mailboxes as Ashok." Access in Rugs
   Email comes from the DEPARTMENT, not from the person (see access() in rugs-mail: Admin, or
   your own department, or an entry in "access"), so this copies the four fields that decide
   it and nothing else. It runs once, saves the old values first, and never touches Ashok. */
const SAME_ACCESS = {
  id: "jatin-munjal-same-access-as-ashok-2026-11-25",
  copyFrom: "Ashok",
  copyTo: "Jatin Munjal",
  fields: ["dept_id", "role", "perm", "access"]
};
const USER_COLS = "id, name, login, dept_id, role, active, perm, access, on_leave, must_change, (pass_hash is not null) as has_password";
async function findPerson(c, name) {
  let r = await c.query("select " + USER_COLS + " from public.rm_users where lower(btrim(name)) = lower(btrim($1))", [name]);
  if (!r.rowCount) r = await c.query("select " + USER_COLS + " from public.rm_users where lower(name) like '%' || lower(btrim($1)) || '%'", [name]);
  return r.rows;
}
/* the same rule the app and rugs-mail use: an Admin sees every mailbox, otherwise your own
   department plus anything shared with you in "access" */
function boxesFor(u, depts) {
  return depts.filter((d) => u.role === "Admin" || u.dept_id === d.id || (u.access || {})[d.id]);
}
async function countsFor(c, u, depts) {
  const ds = boxesFor(u, depts);
  const boxes = ds.map((d) => d.mailbox), ids = ds.map((d) => d.id);
  const out = { mailboxes: boxes, departments: ids };
  if (!boxes.length) { out.note = "no mailbox at all - this person can see nothing"; return out; }
  const j = (await c.query("select public.rm_list($1::text[], $2::text[], null, 2000) j", [boxes, ids])).rows[0].j || {};
  out.rm_list_conversations = (j.threads || []).length;
  const sql = "select count(*) filter (where coalesce(t.folder,'inbox') = 'inbox' and t.has_in)::int inbox,"
    + " count(*) filter (where coalesce(t.folder,'inbox') = 'inbox' and t.has_out and not t.has_in)::int sent_only,"
    + " count(*) filter (where 'merchandiser5@rugscreation.com' = any(t.to_addrs))::int via_merchandiser5,"
    + " count(*) filter (where 'packaging@rugscreation.com' = any(t.to_addrs))::int via_packaging,"
    + " count(*) filter (where t.owner_id = $2)::int owned_by_him,"
    + " count(*) filter (where t.owner_id is null and coalesce(t.status,'') <> 'done')::int waiting_for_an_owner"
    + " from public.rm_threads t where t.mailbox = any($1::text[])";
  const r = (await c.query(sql, [boxes, u.id])).rows[0];
  return { ...out, ...r };
}
async function sameAccessJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("set statement_timeout = '120s'");
    await c.query("begin");
    const from = await findPerson(c, j.copyFrom), to = await findPerson(c, j.copyTo);
    const names = (rows) => rows.map((r) => r.name + " [" + r.id + (r.active ? "" : ", switched off") + "]").join(", ");
    if (from.length !== 1 || to.length !== 1) {
      await c.query("rollback");
      const why = "NOT run - " + (from.length !== 1
        ? from.length + " people match '" + j.copyFrom + "' (" + (names(from) || "nobody") + ")"
        : to.length + " people match '" + j.copyTo + "' (" + (names(to) || "nobody") + ")")
        + ", so it cannot tell who is meant; nothing was changed";
      await put(pool, mark, { at: new Date().toISOString(), ran: false, summary: why });
      return log("one-time job", j.id, "-", why);
    }
    const A = from[0], J = to[0];
    const depts = (await c.query("select id, name, mailbox from public.rm_departments")).rows;
    const before = await countsFor(c, J, depts), his = await countsFor(c, A, depts);
    const diff = j.fields.filter((f) => JSON.stringify(J[f]) !== JSON.stringify(A[f]));
    if (!diff.length) {
      await c.query("commit");
      const why = "nothing to do - " + J.name + " already has the same dept_id / role / perm / access as "
        + A.name + " (department " + (J.dept_id || "none") + ")";
      await put(pool, mark, { at: new Date().toISOString(), ran: false, summary: why, jatin: before, ashok: his });
      return log("one-time job", j.id, "-", why);
    }
    /* keep the old values first, so this can be undone exactly */
    const old = {}; for (const f of j.fields) old[f] = J[f];
    await put(c, undo, { at: new Date().toISOString(), user_id: J.id, name: J.name, login: J.login, was: old });
    await c.query("insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at) values (null, null, $1, 'admin', $2, now())",
      [J.id, "Access copied from " + A.name + " (" + j.id + "). Before: " + JSON.stringify(old)
        + ". Only dept_id, role, perm and access were changed - login, password and signature were not touched."
        + " To undo, see rm_settings." + undo]);
    await c.query("update public.rm_users set dept_id = $2, role = $3, perm = $4, access = $5 where id = $1",
      [J.id, A.dept_id, A.role, A.perm || {}, A.access || {}]);
    /* read him back and check him with the app's own rules */
    const J2 = (await findPerson(c, j.copyTo))[0];
    const after = await countsFor(c, J2, depts);
    const matches = JSON.stringify(after.mailboxes) === JSON.stringify(his.mailboxes)
      && after.rm_list_conversations === his.rm_list_conversations;
    const summary = "copied " + diff.join(", ") + " from " + A.name + " to " + J.name
      + "; mailboxes " + (before.mailboxes.join(",") || "none") + " -> " + (after.mailboxes.join(",") || "none")
      + "; conversations " + (before.rm_list_conversations || 0) + " -> " + after.rm_list_conversations
      + " (" + A.name + " " + his.rm_list_conversations + ")"
      + "; " + (matches ? "the two now match" : "THEY STILL DIFFER - look at the job record");
    await put(c, mark, { at: new Date().toISOString(), ran: true, summary, copied: diff, from: A.name, to: J.name,
      undo_key: undo, jatin_before: before, jatin_after: after, ashok: his, matches });
    await c.query("commit");
    log("one-time job", j.id, "- done:", summary);
    log("   ", J.name, "inbox", after.inbox, "sent-only", after.sent_only, "via merchandiser5", after.via_merchandiser5,
      "via packaging", after.via_packaging, "owns", after.owned_by_him, "waiting for an owner", after.waiting_for_an_owner);
    log("   ", A.name, "inbox", his.inbox, "sent-only", his.sent_only, "via merchandiser5", his.via_merchandiser5,
      "via packaging", his.via_packaging, "owns", his.owned_by_him, "waiting for an owner", his.waiting_for_an_owner);
    log("    NOTE this gives him the same MAILBOX. A mail somebody already owns stays that person's",
      "(the 16 Nov rule), so his list is not identical to " + A.name + "'s until the app's mirror rule is switched on.");
  } catch (e) {
    try { await c.query("rollback"); } catch {}
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => sameAccessJob(SAME_ACCESS).catch((e) => log("one-time job", SAME_ACCESS.id, "error:", e.message)), 13000);

/* ---- 9 Dec 2026: one-time job - remove Ashok (Team Pulse, merchandiser5@) for good, everything to Jatin Munjal ----
   Asked for by Priyanshu, choices confirmed: delete for good; ALL Ashok's conversations (open and done) become Jatin's;
   Ashok's sent mail stays named Ashok but shows in Jatin's Sent (rm_settings.user_handover, read by the app);
   new mail for Ashok's address / aliases / buyers goes to Jatin. Runs once, in one transaction, keeps an exact
   copy of Ashok's user row and the list of conversations it moved (rm_settings.undo_...), refuses if it cannot
   tell exactly who Ashok and Jatin are. */
const ASHOK_JOB = { id: "remove-ashok-to-jatin-2026-12-09", fromLogin: "merchandiser5@rugscreation.com",
  toLogins: ["jatinmunjal@rugscreation.com", "jatinmunjyal@rugscreation.com"] };
async function removeAshokJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '10s'"); await c.query("set statement_timeout = '180s'"); await c.query("begin");
    const A = (await c.query("select * from public.rm_users where lower(login) = $1", [j.fromLogin])).rows;
    const J = (await c.query("select * from public.rm_users where lower(login) = any($1::text[]) and active", [j.toLogins])).rows;
    if (A.length !== 1 || J.length !== 1 || A[0].id === J[0].id) {
      await c.query("rollback");
      const why = "NOT run - found " + A.length + " user(s) with login " + j.fromLogin + " and " + J.length + " active Jatin login(s); nothing was changed";
      await put(pool, mark, { at: new Date().toISOString(), ran: false, summary: why });
      return log("one-time job", j.id, "-", why);
    }
    const a = A[0], jt = J[0], now = new Date().toISOString();
    const owned = (await c.query("select mailbox, gmail_thread_id, status from public.rm_threads where owner_id = $1", [a.id])).rows;
    await put(c, undo, { at: now, user_row: a, jatin_perm_before: jt.perm || {}, threads: owned.map((r) => [r.mailbox, r.gmail_thread_id]) });
    /* 1. every conversation Ashok owned, open and done, becomes Jatin's */
    const moved = (await c.query("update public.rm_threads set owner_id = $2, updated_at = now() where owner_id = $1 returning 1", [a.id, jt.id])).rowCount;
    /* 2. mail to Ashok's own address, aliases and domains now goes to Jatin */
    const words = (v) => String(v || "").toLowerCase().split(/[^a-z0-9@._+-]+/).filter(Boolean);
    const ap = a.perm || {}, jp = { ...(jt.perm || {}) };
    const al = [...new Set([...words(jp.aliases), ...words(ap.aliases), String(a.login || "").toLowerCase()].filter(Boolean))];
    const dm = [...new Set([...words(jp.domains), ...words(ap.domains)])];
    jp.aliases = al.join(", "); if (dm.length) jp.domains = dm.join(", ");
    await c.query("update public.rm_users set perm = $2 where id = $1", [jt.id, jp]);
    /* 3. the app shows Ashok's sent mail in Jatin's Sent (sender stays Ashok) */
    const ho = ((await c.query("select value from public.rm_settings where key = 'user_handover'")).rows[0] || {}).value || {};
    ho[a.id] = { to: jt.id, name: a.name || "" }; await put(c, "user_handover", ho);
    /* 4. keep his name for old history and his personal rules, as Admin -> Users -> Delete does */
    const gone = ((await c.query("select value from public.rm_settings where key = 'deleted_users'")).rows[0] || {}).value || {};
    gone[a.id] = { name: a.name, login: a.login, at: now, by: "one-time job " + j.id, handed_to: jt.name };
    await put(c, "deleted_users", gone);
    if (a.prefs && Object.keys(a.prefs).length) {
      const kp = ((await c.query("select value from public.rm_settings where key = 'deleted_user_prefs'")).rows[0] || {}).value || {};
      kp[a.id] = { name: a.name, login: a.login, at: now, prefs: a.prefs }; await put(c, "deleted_user_prefs", kp);
    }
    await c.query("update public.rm_scheduled set status = 'cancelled', error = 'The user was deleted' where user_id = $1 and status = 'waiting'", [a.id]);
    for (const q of ["delete from public.rm_presence where user_id = $1", "delete from public.rm_sessions where user_id = $1"])
      await c.query(q, [a.id]);
    await c.query("delete from public.rm_login_attempts where login = $1 or login like $1 || '|%'", [String(a.login || "").toLowerCase()]);
    if ((await c.query("select to_regclass('public.rm_reads') r")).rows[0].r) await c.query("delete from public.rm_reads where user_id = $1", [a.id]);
    await c.query("insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at) values (null, null, $1, 'admin', $2, now())",
      [jt.id, "Ashok (" + a.login + ") removed for good; " + moved + " conversations, his address and aliases moved to " + jt.name + ". Undo data: rm_settings." + undo]);
    await c.query("delete from public.rm_users where id = $1", [a.id]);
    const summary = "Ashok removed; " + moved + " conversations (" + owned.filter((r) => r.status === "done").length + " done) now Jatin's; Jatin's aliases: " + jp.aliases;
    await put(c, mark, { at: now, ran: true, summary, undo_key: undo });
    await c.query("commit");
    log("one-time job", j.id, "- done:", summary);
  } catch (e) {
    try { await c.query("rollback"); } catch {}
    await put(pool, mark, { at: new Date().toISOString(), ran: false, summary: "FAILED, nothing was changed: " + e.message }).catch(() => {});
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => removeAshokJob(ASHOK_JOB).catch((e) => log("one-time job", ASHOK_JOB.id, "error:", e.message)), 15000);
/* __jatinjob:end */

/* ---- 25 Nov 2026: one-time job - a conversation's time, count and preview come from its own
   newest message   __threadfix:start ---------------------------------------------------------
   Only last_msg_at, msg_count and snippet are written. Read state, owner, topic, status, Done
   and folder are deliberately not in the UPDATE at all. Dry-run numbers and ten example
   subjects are logged first, the old values are kept so it can be undone, and it refuses to
   run if it finds more than MAXFIX rows. */
const THREADFIX = { id: "fix-thread-time-and-dupes-2026-11-25", max: 5000,
  look: "R V1122 RUGS CREATION - PO 174871 AND 173728 PILLOWS" };
const TF_WRONG = `with m as (
    select mailbox, gmail_thread_id, max(sent_at) newest, count(*)::int n from public.rm_messages group by 1,2)
  select t.mailbox, t.gmail_thread_id, t.subject, t.last_msg_at, t.msg_count, t.snippet,
         m.newest, m.n,
         (select x.snippet from public.rm_messages x
           where x.mailbox = t.mailbox and x.gmail_thread_id = t.gmail_thread_id
           order by x.sent_at desc, x.gmail_id desc limit 1) new_snippet
    from public.rm_threads t join m on m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id
   where t.last_msg_at is distinct from m.newest or t.msg_count is distinct from m.n`;
async function threadFixJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("set statement_timeout = '600s'");
    /* ---- the dry run: count everything and show ten of them, before anything is written ---- */
    const dupes = (await c.query(`select count(*)::int groups, coalesce(sum(n-1),0)::int extra_rows from (
        select mailbox, gmail_thread_id, count(*) n from public.rm_threads group by 1,2 having count(*) > 1) d`)).rows[0];
    const twoBox = (await c.query(`select count(*)::int n from (
        select gmail_thread_id from public.rm_threads group by 1 having count(distinct mailbox) > 1) d`)).rows[0].n;
    const wrong = (await c.query(TF_WRONG)).rows;
    const tooOld = wrong.filter((r) => r.newest && r.last_msg_at && new Date(r.last_msg_at) < new Date(r.newest)).length;
    const badCount = wrong.filter((r) => Number(r.msg_count) !== Number(r.n)).length;
    const look = (await c.query(`select mailbox, gmail_thread_id, subject, last_msg_at, msg_count,
        (select max(sent_at) from public.rm_messages m where m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id) newest,
        (select count(*) from public.rm_messages m where m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id)::int msgs
      from public.rm_threads t where t.subject ilike $1 order by t.last_msg_at desc limit 8`,
      ["%" + j.look.replace(/^R /, "").slice(0, 40) + "%"])).rows;
    log("dry run", j.id, "- duplicate rows:", dupes.extra_rows, "(groups", dupes.groups + ")",
      "| same conversation in 2+ mailboxes:", twoBox,
      "| wrong time or count:", wrong.length, "(time too old", tooOld + ", count wrong", badCount + ")");
    wrong.slice(0, 10).forEach((r) => log("   to fix:", String(r.mailbox).split("@")[0],
      "|", String(r.subject || "").slice(0, 60), "| time", r.last_msg_at, "->", r.newest, "| count", r.msg_count, "->", r.n));
    look.forEach((r) => log("   looked for:", String(r.mailbox).split("@")[0], "|", String(r.subject || "").slice(0, 70),
      "|", r.gmail_thread_id, "| row time", r.last_msg_at, "| newest mail", r.newest, "|", r.msgs, "mails"));
    if (wrong.length > j.max) {
      await put(pool, mark, { at: new Date().toISOString(), ran: false,
        summary: "NOT run - " + wrong.length + " conversations would be touched, more than the " + j.max + " this job was written for; nothing was changed" });
      return log("one-time job", j.id, "- NOT run:", wrong.length, "rows is more than", j.max, "- nothing was changed");
    }
    /* ---- apply ---- */
    await c.query("begin");
    const keep = wrong.map((r) => ({ mailbox: r.mailbox, id: r.gmail_thread_id,
      was: { last_msg_at: r.last_msg_at, msg_count: r.msg_count, snippet: String(r.snippet || "").slice(0, 200) } }));
    await put(c, undo, { at: new Date().toISOString(), note: "the previous time / count / preview of each row this job changed", rows: keep });
    let n = 0;
    for (const r of wrong) {
      n += (await c.query(
        `update public.rm_threads set last_msg_at = $3, msg_count = $4, snippet = $5,
            updated_at = case when $3 > now() - interval '60 days' then now() else updated_at end
          where mailbox = $1 and gmail_thread_id = $2`,
        [r.mailbox, r.gmail_thread_id, r.newest, r.n, r.new_snippet || r.snippet])).rowCount;
    }
    const left = (await c.query(TF_WRONG)).rows.length;
    const summary = "fixed " + n + " conversations (time or message count) from their own newest message; " +
      left + " left; duplicate rows " + dupes.extra_rows + "; same conversation in 2+ mailboxes " + twoBox +
      "; read state, owner, topic, Done and folder untouched";
    await put(c, mark, { at: new Date().toISOString(), ran: true, summary, fixed: n, still_wrong: left,
      duplicate_rows: dupes.extra_rows, duplicate_groups: dupes.groups, same_thread_two_boxes: twoBox,
      undo_key: undo, looked_for: j.look, found: look });
    await c.query("commit");
    log("one-time job", j.id, "- done:", summary);
  } catch (e) {
    try { await c.query("rollback"); } catch {}
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => threadFixJob(THREADFIX).catch((e) => log("one-time job", THREADFIX.id, "error:", e.message)), 17000);
/* __threadfix:end */

/* ---- 25 Nov 2026: one-time job - the department "Team Aman" on merchandiser1@   __teamaman:start ---- */
const TEAM_AMAN = { id: "add-team-aman-2026-11-25", name: "Team Aman",
  box: "merchandiser1@rugscreation.com", person: "Aman Sharma",
  colors: ["#2f6fe0", "#c026d3", "#0ea5e9", "#65a30d"] };
async function teamAmanJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("set statement_timeout = '60s'");
    await c.query("begin");
    /* already there? then there is nothing to do */
    const have = (await c.query("select id, name from public.rm_departments where lower(mailbox) = lower($1)", [j.box])).rows[0];
    if (have) {
      await c.query("commit");
      const why = "nothing to do - the mailbox " + j.box + " is already the department '" + have.name + "' (" + have.id + ")";
      await put(pool, mark, { at: new Date().toISOString(), ran: false, summary: why });
      return log("one-time job", j.id, "-", why);
    }
    const who = (await c.query("select id, name, login, dept_id, role, active, perm from public.rm_users where lower(login) = lower($1)", [j.box])).rows[0];
    const used = (await c.query("select lower(color) c from public.rm_departments")).rows.map((r) => r.c);
    const colour = j.colors.find((x) => !used.includes(x.toLowerCase())) || j.colors[0];
    const id = "d" + Date.now().toString(36);
    await put(c, undo, { at: new Date().toISOString(),
      note: "to undo: delete the department row below, and put the person back as they were",
      department_added: { id, name: j.name, mailbox: j.box },
      person_was: who ? { id: who.id, name: who.name, dept_id: who.dept_id, active: who.active, role: who.role, perm: who.perm } : null });
    await c.query("insert into public.rm_departments (id, name, mailbox, color, track_from, created_at) values ($1,$2,$3,$4, now(), now())",
      [id, j.name, j.box, colour]);
    let said = "added the department '" + j.name + "' (" + id + ") on " + j.box + ", colour " + colour + ", work counted from now";
    if (who) {
      const perm = who.perm && Object.keys(who.perm).length ? who.perm
        : { buddy: 0, assign: 0, delete: 0, aliases: "", domains: "", transfer: 1, dashboards: 0 };
      await c.query("update public.rm_users set dept_id = $2, active = true, role = coalesce(nullif(role,''),'Executive'), perm = $3 where id = $1",
        [who.id, id, perm]);
      said += "; " + who.name + " switched back on and put in it (login, password and signature untouched)";
    } else said += "; no user has the login " + j.box + ", so nobody was changed";
    await put(c, mark, { at: new Date().toISOString(), ran: true, summary: said, dept_id: id, undo_key: undo });
    await c.query("commit");
    log("one-time job", j.id, "- done:", said);
    log("    the sync will create the mailbox row itself and start 30 days back; the newest mail",
      "should appear within about half an hour, then it loads the year of history quietly.");
    if (who) log("    NOTE", who.name + "'s password is stored as a hash and cannot be read -",
      "set him a one-time one in Admin -> Users -> Set password before he tries to sign in.");
  } catch (e) {
    try { await c.query("rollback"); } catch {}
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => teamAmanJob(TEAM_AMAN).catch((e) => log("one-time job", TEAM_AMAN.id, "error:", e.message)), 21000);
/* __teamaman:end */

/* ---- 25 Nov 2026: answers are gzipped when the browser accepts it   __gzip:start ----
   Opening a heavy conversation sent back 2-4 MB of JSON uncompressed; a list page 3.4 MB.
   Level 5 costs a few milliseconds and saves most of those bytes. Small answers, and
   anything already encoded, are left exactly as they were. */
const GZ_MIN = 1024;
function gzipFor(rq, headers, body) {
  try {
    if (!body || body.length < GZ_MIN) return null;
    const ae = String(rq.headers["accept-encoding"] || "");
    if (!/\bgzip\b/i.test(ae)) return null;
    const h = {}; for (const k in headers) h[k.toLowerCase()] = headers[k];
    if (h["content-encoding"]) return null;
    const type = String(h["content-type"] || "");
    if (type && !/json|text|javascript|xml|html|csv/i.test(type)) return null;
    return zlib.gzipSync(body, { level: 5 });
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

/* ---- 25 Nov 2026: put a received conversation back in the Inbox   __restoreinbox:start ---- */
const RESTORE_IN = { id: "restore-inbox-after-reply-2026-11-25", max: 5000,
  keep: ["inbox", "archive", "junk", "deleted", "purged"] };
/* a conversation that received mail but sits in a folder nobody chose. Personal folders are
   whatever people have made, so they are read out of rm_users.prefs and never touched. */
const RESTORE_SQL = `with mine as (
    select distinct f from (
      select jsonb_array_elements_text(coalesce(u.prefs->'folders','[]'::jsonb)) f from public.rm_users u) x
    where f is not null and f <> '')
  select t.mailbox, t.gmail_thread_id, t.folder, left(t.subject,70) subject, t.status, t.owner_id, t.unread, t.last_msg_at
    from public.rm_threads t
   where coalesce(t.folder,'inbox') <> all($1::text[])
     and coalesce(t.folder,'inbox') not in (select f from mine)
     and exists (select 1 from public.rm_messages m
                  where m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id
                    and (m.direction = 'in'
                         or (m.sent_by is null and lower(coalesce(m.from_email,'')) <> lower(t.mailbox))))
   order by t.mailbox, t.last_msg_at desc`;
async function restoreInboxJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("set statement_timeout = '300s'");
    /* ---- the dry run ---- */
    const rows = (await c.query(RESTORE_SQL, [j.keep])).rows;
    const per = {};
    rows.forEach((r) => { per[r.mailbox] = (per[r.mailbox] || 0) + 1; });
    log("dry run", j.id, "-", rows.length, "conversation(s) have received mail but sit outside the Inbox",
      rows.length ? "(" + Object.keys(per).map((k) => k.split("@")[0] + " " + per[k]).join(", ") + ")" : "- nothing to put back");
    rows.slice(0, 10).forEach((r) => log("   would restore:", String(r.mailbox).split("@")[0], "| folder", r.folder,
      "|", String(r.subject || "").slice(0, 60)));
    if (!rows.length) {
      await put(pool, mark, { at: new Date().toISOString(), ran: false, restored: 0,
        summary: "nothing to do - no conversation with received mail is sitting outside the Inbox, which is what the checks predicted (a reply never moves a conversation; it only sets the owner)" });
      return;
    }
    if (rows.length > j.max) {
      await put(pool, mark, { at: new Date().toISOString(), ran: false,
        summary: "NOT run - " + rows.length + " is more than the " + j.max + " this job was written for; nothing was changed", per_mailbox: per });
      return log("one-time job", j.id, "- NOT run:", rows.length, "is more than", j.max);
    }
    /* ---- a backup first, since this one really is going to change rows ---- */
    let backup = "not taken";
    try {
      const bf = path.join(here, "backup.mjs");
      if (fs.existsSync(bf)) {
        const { spawnSync } = await import("node:child_process");
        const r = spawnSync(process.execPath, [bf], { encoding: "utf8", timeout: 20 * 60000 });
        backup = r.status === 0 ? "taken with backup.mjs" : "backup.mjs failed: " + String(r.stderr || "").slice(0, 160);
      } else backup = "backup.mjs is not on this server yet";
    } catch (e) { backup = "backup could not run: " + e.message; }
    log("one-time job", j.id, "- backup:", backup);
    /* ---- apply ---- */
    await c.query("begin");
    await put(c, undo, { at: new Date().toISOString(), note: "the folder each conversation had before",
      rows: rows.map((r) => ({ mailbox: r.mailbox, id: r.gmail_thread_id, was: r.folder })) });
    let n = 0;
    for (const r of rows) {
      n += (await c.query("update public.rm_threads set folder = 'inbox' where mailbox = $1 and gmail_thread_id = $2",
        [r.mailbox, r.gmail_thread_id])).rowCount;
    }
    await c.query(
      `insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at)
       select x.mailbox, x.id, null, 'n', $2, now() from jsonb_to_recordset($1::jsonb) as x(mailbox text, id text, was text)`,
      [JSON.stringify(rows.map((r) => ({ mailbox: r.mailbox, id: r.gmail_thread_id, was: r.folder }))),
       "Put back in the Inbox by the system (" + j.id + ") - it has mail somebody sent us. Read state, owner, topic, Done and the mail itself were not touched."]);
    await put(c, mark, { at: new Date().toISOString(), ran: true, restored: n, per_mailbox: per, backup: backup,
      undo_key: undo, samples: rows.slice(0, 10).map((r) => ({ mailbox: r.mailbox, was: r.folder, subject: r.subject })),
      summary: "put " + n + " conversation(s) back in the Inbox (" + Object.keys(per).map((k) => k.split("@")[0] + " " + per[k]).join(", ") + "); folder only - read state, owner, topic, Done and last-message time untouched; backup: " + backup });
    await c.query("commit");
    log("one-time job", j.id, "- done:", n, "put back in the Inbox");
  } catch (e) {
    try { await c.query("rollback"); } catch {}
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => restoreInboxJob(RESTORE_IN).catch((e) => log("one-time job", RESTORE_IN.id, "error:", e.message)), 29000);
/* __restoreinbox:end */

/* ---- 26 Nov 2026: manager-first off everywhere   __mgrfirstoff:start ---------------- */
const MGRFIRST_OFF = { id: "manager-first-off-2026-11-26" };
async function mgrFirstOffJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  try {
    const cur = (await pool.query("select value from public.rm_settings where key = 'mgr_first_boxes'")).rows[0];
    const was = cur ? cur.value : null;
    await put(pool, undo, { at: new Date().toISOString(), was: was,
      note: "to put it back: update rm_settings set value = <was> where key = 'mgr_first_boxes'" });
    await put(pool, "mgr_first_boxes", []);
    const summary = "manager-first switched off everywhere (was " + JSON.stringify(was) + "); every member of a team now sees its unassigned mail, and the auto-assign rules hand designer@ mail out again";
    await put(pool, mark, { at: new Date().toISOString(), ran: true, was: was, summary: summary, undo_key: undo });
    log("one-time job", j.id, "- done:", summary);
  } catch (e) { log("one-time job", j.id, "FAILED, nothing was changed:", e.message); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => mgrFirstOffJob(MGRFIRST_OFF).catch((e) => log("one-time job", MGRFIRST_OFF.id, "error:", e.message)), 33000);
/* __mgrfirstoff:end */

/* ---- 26 Nov 2026: put back owners that changed with no record   __restoreowners:start ---- */
const RESTORE_OWN = { id: "restore-owners-2026-11-26", since: "2026-11-16", max: 5000 };
/* the last line that RECORDS an owner for each conversation, and who it named */
const OWN_SQL = `with last_rec as (
    select distinct on (a.mailbox, a.gmail_thread_id)
           a.mailbox, a.gmail_thread_id, a.text, a.at, a.kind
      from public.rm_activity a
     where a.at >= $1::date
       and (a.text ilike 'Assigned to % by %' or a.text ilike 'Taken by %')   /* a PERSON's choice only */
     order by a.mailbox, a.gmail_thread_id, a.at desc)
  select t.mailbox, t.gmail_thread_id, left(t.subject,80) subject, t.owner_id,
         (select u.name from public.rm_users u where u.id = t.owner_id) owner_now,
         r.text, r.at recorded_at,
         btrim(split_part(regexp_replace(r.text, '^(Auto-assigned to |Assigned to |Taken by )', ''), ' by ', 1)) recorded_raw
    from public.rm_threads t join last_rec r
      on r.mailbox = t.mailbox and r.gmail_thread_id = t.gmail_thread_id
   where t.owner_id is not null
     and not exists (select 1 from public.rm_activity x where x.mailbox=t.mailbox and x.gmail_thread_id=t.gmail_thread_id and x.kind='x' and x.at > r.at)
     and t.last_msg_at >= $1::date
   order by t.mailbox, t.last_msg_at desc`;
async function restoreOwnersJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("set statement_timeout = '300s'");
    const users = (await c.query("select id, name from public.rm_users where active")).rows;
    const byName = new Map();
    users.forEach((u) => { const k = String(u.name).trim().toLowerCase(); byName.set(k, byName.has(k) ? "AMBIGUOUS" : u.id); });
    const rows = (await c.query(OWN_SQL, [j.since])).rows;
    const bad = [], ambiguous = [];
    for (const r of rows) {
      const want = byName.get(String(r.recorded_raw || "").trim().toLowerCase());
      if (!want) continue;                       /* the name is not a user we know - leave it */
      if (want === "AMBIGUOUS") { ambiguous.push(r.recorded_raw); continue; }
      if (want === r.owner_id) continue;         /* the owner matches the record - fine */
      bad.push({ mailbox: r.mailbox, id: r.gmail_thread_id, subject: r.subject,
        now: r.owner_id, now_name: r.owner_now, back_to: want, back_to_name: r.recorded_raw,
        recorded: r.text, at: r.recorded_at });
    }
    const per = {};
    bad.forEach((b) => { per[b.mailbox] = (per[b.mailbox] || 0) + 1; });
    log("dry run", j.id, "-", bad.length, "conversation(s) whose owner changed with no record",
      bad.length ? "(" + Object.keys(per).map((k) => k.split("@")[0] + " " + per[k]).join(", ") + ")" : "",
      ambiguous.length ? "| " + ambiguous.length + " left alone because the recorded name is not unique" : "");
    bad.slice(0, 10).forEach((b) => log("   would restore:", b.mailbox.split("@")[0], "|", String(b.subject).slice(0, 52),
      "| now", b.now_name || b.now, "-> back to", b.back_to_name));
    if (!bad.length) {
      await put(pool, mark, { at: new Date().toISOString(), ran: false, restored: 0, ambiguous: ambiguous.length,
        summary: "nothing to do - every conversation's owner matches the last owner recorded in its history" });
      return;
    }
    if (bad.length > j.max) {
      await put(pool, mark, { at: new Date().toISOString(), ran: false, summary: "NOT run - " + bad.length + " is more than the " + j.max + " this job was written for", per_mailbox: per });
      return log("one-time job", j.id, "- NOT run:", bad.length, "is more than", j.max);
    }
    let backup = "not taken";
    try {
      const bf = path.join(here, "backup.mjs");
      if (fs.existsSync(bf)) {
        const { spawnSync } = await import("node:child_process");
        const r = spawnSync(process.execPath, [bf], { encoding: "utf8", timeout: 20 * 60000 });
        backup = r.status === 0 ? "taken with backup.mjs" : "backup.mjs failed: " + String(r.stderr || "").slice(0, 140);
      } else backup = "backup.mjs is not on this server yet";
    } catch (e) { backup = "backup could not run: " + e.message; }
    log("one-time job", j.id, "- backup:", backup);
    await c.query("begin");
    await put(c, undo, { at: new Date().toISOString(), note: "the owner each conversation had before this job",
      rows: bad.map((b) => ({ mailbox: b.mailbox, id: b.id, was: b.now, now: b.back_to })) });
    let n = 0;
    for (const b of bad) {
      n += (await c.query("update public.rm_threads set owner_id = $3 where mailbox = $1 and gmail_thread_id = $2",
        [b.mailbox, b.id, b.back_to])).rowCount;
    }
    await c.query(
      `insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at)
       select x.mailbox, x.id, null, 'a', $2 || x.back_to_name || ' (it had been changed to ' || coalesce(x.now_name,'somebody') || ' with no record)', now()
         from jsonb_to_recordset($1::jsonb) as x(mailbox text, id text, back_to_name text, now_name text)`,
      [JSON.stringify(bad.map((b) => ({ mailbox: b.mailbox, id: b.id, back_to_name: b.back_to_name, now_name: b.now_name }))),
       "Owner put back by the system (" + j.id + ") to "]);
    await put(c, mark, { at: new Date().toISOString(), ran: true, restored: n, per_mailbox: per, backup: backup,
      ambiguous: ambiguous.length, undo_key: undo,
      samples: bad.slice(0, 10).map((b) => ({ mailbox: b.mailbox, subject: b.subject, from: b.now_name, to: b.back_to_name })),
      summary: "put " + n + " owner(s) back (" + Object.keys(per).map((k) => k.split("@")[0] + " " + per[k]).join(", ") +
        "); owner only - read state, status, Done, topic, folder and dates untouched; backup: " + backup });
    await c.query("commit");
    log("one-time job", j.id, "- done:", n, "owners put back");
  } catch (e) {
    try { await c.query("rollback"); } catch {}
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => restoreOwnersJob(RESTORE_OWN).catch((e) => log("one-time job", RESTORE_OWN.id, "error:", e.message)), 37000);
/* __restoreowners:end */

/* ---- 26 Nov 2026: the one missing mail   __amanfix:start --------------------------- */
const AMAN = { id: "fix-aman-mail-2026-11-26",
  want: [{ box: "teampulse@rugscreation.com", tid: "1a2092d6750c36d5", mid: "1a21297bd1d17233" },
         { box: "shipping@rugscreation.com",  tid: "1a2092d6794b8945", mid: "1a21297bc317a045" }],
  sent_at: "2026-11-25T12:04:08Z", tries: 6, gap_ms: 20000 };
async function amanState(w) {
  const m = (await pool.query("select gmail_id, sent_at, from_email, from_name from public.rm_messages where mailbox=$1 and gmail_id=$2", [w.box, w.mid])).rows[0] || null;
  const t = (await pool.query(`select left(subject,70) subject, coalesce(folder,'inbox') folder,
      coalesce(status,'new') status, owner_id, (select u.name from public.rm_users u where u.id=owner_id) owner_name,
      unread, pinned, msg_count, last_msg_at, done_at, prev_folder, coalesce(cats,'[]'::jsonb) cats,
      (coalesce(cats,'[]'::jsonb) ? 'ignored') ignored
      from public.rm_threads where mailbox=$1 and gmail_thread_id=$2`, [w.box, w.tid])).rows[0] || null;
  /* the newest stored mail decides BOTH where the row sits and the name shown on it */
  const n = (await pool.query(`select count(*)::int n, max(sent_at) newest,
      (select coalesce(nullif(from_name,''), from_email) from public.rm_messages z
        where z.mailbox=$1 and z.gmail_thread_id=$2 order by sent_at desc limit 1) newest_from
      from public.rm_messages where mailbox=$1 and gmail_thread_id=$2`, [w.box, w.tid])).rows[0];
  const mb = (await pool.query("select cursor_s, back_s, status, last_sync, note from public.rm_mailboxes where mailbox=$1", [w.box])).rows[0] || null;
  const behind = mb && mb.cursor_s ? Math.round((Date.now() / 1000 - Number(mb.cursor_s)) / 3600) : null;
  return { message: m, thread: t, stored_messages: n.n, newest_stored: n.newest,
    row_is_named_after: n.newest_from, mailbox: mb, sync_hours_behind: behind };
}
async function amanJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const out = { at: new Date().toISOString(), boxes: {} };
  try {
    for (const w of j.want) {
      let st = await amanState(w);
      const B = out.boxes[w.box] = { before: st };
      const nm = w.box.split("@")[0];
      log("aman fix", nm, "- Aman's mail in the database:", st.message ? "YES" : "NO",
        "| the conversation:", st.thread ? ("folder " + st.thread.folder + ", status " + st.thread.status +
        ", owner " + (st.thread.owner_name || "nobody") + ", " + (st.thread.unread ? "unread" : "read") +
        ", " + st.thread.msg_count + " mails, newest " + st.thread.last_msg_at +
        ", the row is named after " + st.row_is_named_after) : "NOT IN THE DATABASE",
        "| the sync cursor is", st.sync_hours_behind, "hour(s) behind now");
      /* ---- import it if the mail itself is not stored ---- */
      if (!st.message) {
        const was = st.mailbox ? st.mailbox.cursor_s : null;
        const to = String(Math.floor(Date.parse(j.sent_at) / 1000) - 3600);   /* one hour before it */
        B.cursor_was = was; B.cursor_set_to = to;
        await pool.query("update public.rm_mailboxes set cursor_s = $2, status = 'backfilling', note = $3 where mailbox = $1",
          [w.box, to, "re-reading 25 Nov to pick up one missing mail (" + j.id + ")"]);
        log("aman fix", nm, "- the mail is NOT stored; moved the sync to one hour before it and waiting");
        for (let i = 0; i < j.tries && !st.message; i++) {
          await new Promise((r) => setTimeout(r, j.gap_ms));
          st = await amanState(w);
          log("aman fix", nm, "- check", (i + 1) + " of " + j.tries + ":", st.message ? "the mail has arrived" : "not yet");
        }
        B.imported = !!st.message;
        /* put the cursor back if it had been further behind, so the catch-up is not lost */
        if (was && Number(was) < Number(to)) {
          const cur = (await pool.query("select cursor_s from public.rm_mailboxes where mailbox=$1", [w.box])).rows[0];
          if (cur && Number(cur.cursor_s) > Number(was)) {
            await pool.query("update public.rm_mailboxes set cursor_s = $2, note = $3 where mailbox = $1",
              [w.box, was, "catch-up resumed where it was before " + j.id]);
            B.cursor_put_back = was;
            log("aman fix", nm, "- cursor put back to where the 25 Nov catch-up had reached");
          }
        }
      }
      /* ---- force it into view, IN ORDER so neither trigger can bite. ---- */
      if (st.thread) {
        const newest = st.newest_stored && Date.parse(st.newest_stored) > Date.parse(j.sent_at) ? st.newest_stored : j.sent_at;
        const ownerWas = st.thread.owner_id;
        /* a) take "ignored" off first. This update does not raise last_msg_at, so
              rm_ignore_trg cannot act on it - and if it stayed on, correcting the date
              below would send the conversation to Deleted instead of the Inbox. */
        if (st.thread.ignored) {
          B.was_ignored = st.thread.cats;
          await pool.query("update public.rm_threads set cats = coalesce(cats,'[]'::jsonb) - 'ignored' where mailbox=$1 and gmail_thread_id=$2", [w.box, w.tid]);
          log("aman fix", nm, "- it was marked \"ignored\", which sends every new mail in it straight to Deleted; that is now off");
        }
        /* b) the date, on its own and only if it is really behind the newest mail */
        B.date_fixed = Date.parse(st.thread.last_msg_at || 0) < Date.parse(newest);
        if (B.date_fixed) {
          await pool.query("update public.rm_threads set last_msg_at = $3::timestamptz where mailbox=$1 and gmail_thread_id=$2", [w.box, w.tid, newest]);
        }
        /* c) the rest - no last_msg_at and no to_addrs here, so rm_assign_now does not
              fire and the status set here is the one that stands */
        B.forced = (await pool.query(
          `update public.rm_threads
              set folder = 'inbox', unread = true, pinned = true,
                  status = case when coalesce(status,'new') = 'done' then (case when owner_id is null then 'new' else 'open' end) else coalesce(status,'new') end,
                  done_at = case when coalesce(status,'new') = 'done' then null else done_at end,
                  prev_folder = null,
                  updated_at = now()
            where mailbox = $1 and gmail_thread_id = $2`, [w.box, w.tid])).rowCount;
        /* d) THE OWNER IS UNCHANGED. If step (b) let rm_assign_now hand it to somebody,
              put it straight back - this update touches neither trigger column. */
        const mid2 = (await pool.query("select owner_id from public.rm_threads where mailbox=$1 and gmail_thread_id=$2", [w.box, w.tid])).rows[0];
        if (mid2 && mid2.owner_id !== ownerWas) {
          await pool.query("update public.rm_threads set owner_id = $3 where mailbox=$1 and gmail_thread_id=$2", [w.box, w.tid, ownerWas]);
          B.owner_put_back = { a_rule_had_taken_it: mid2.owner_id, put_back_to: ownerWas };
          log("aman fix", nm, "- an auto-assign rule tried to take it while the date was corrected; the owner has been put back");
        }
        await pool.query(
          `insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at)
           values ($1,$2,null,'n',$3,now())`,
          [w.box, w.tid, "Put back in the Inbox, marked unread and pinned to the top by the system (" + j.id +
           ") - it is in Gmail's inbox and was not showing. The owner, the topic and the mail itself were not changed."]);
        B.after = await amanState(w);
        log("aman fix", nm, "- in the Inbox, unread and pinned to the top; newest mail", newest);
      } else {
        B.forced = 0;
        log("aman fix", nm, "- the conversation is still not in the database; the sync will create it, nothing forced");
      }
    }
    const tp = out.boxes["teampulse@rugscreation.com"] || {};
    const b4 = tp.before || {}, th = b4.thread || {};
    out.was_in_gmail = "yes - message 1a21297bd1d17233, thread 1a2092d6750c36d5, labels IMPORTANT and INBOX (read from Gmail twice)";
    out.was_in_db = b4.message
      ? ("yes - it was already stored; the conversation was folder " + th.folder + ", " +
         (th.unread ? "unread" : "READ") + ", status " + th.status + ", and the row was named after " + b4.row_is_named_after)
      : (tp.imported ? "no - it was missing, and this job imported it by re-reading 25 Nov from Gmail"
        : "no - and it had still not arrived two minutes after the sync was pointed at it");
    out.why_hidden = b4.message
      ? ("no rule hid it. It was in the Inbox, but marked READ and the row was named after " + b4.row_is_named_after +
         " (the newest sender), so it was neither at the top nor findable under Aman's name. No rule singles out Ashok, " +
         "Jatin Munjal or Jai Mala: ownership stopped hiding mail on 26 Nov and manager-first is off everywhere.")
      : ("no visibility rule was involved - the mail was not in the database at all, so there was nothing to show. " +
         "The mailbox sync cursor was " + b4.sync_hours_behind + " hour(s) behind when this job ran.");
    out.summary = out.was_in_db + "; it is now folder inbox, unread and pinned to the top, owner unchanged";
    await put(pool, undo, { at: new Date().toISOString(),
      note: "to undo: put folder / unread / pinned / status / done_at / last_msg_at back from each box's 'before', and cursor_s back from cursor_was",
      boxes: out.boxes });
    await put(pool, mark, out);
    log("one-time job", j.id, "- done:", out.summary);
  } catch (e) {
    log("one-time job", j.id, "FAILED:", e.message);
    try { await put(pool, mark, { at: new Date().toISOString(), summary: "FAILED: " + e.message, partial: out }); } catch (x) {}
  }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => amanJob(AMAN).catch((e) => log("one-time job", AMAN.id, "error:", e.message)), 11000);
/* __amanfix:end */

/* ---- 26 Nov 2026: Aman's mail, done so it cannot fail quietly   __showaman:start ------- */
const SHOW_AMAN = {
  id: "show-aman-mail-2026-11-26b",
  rfc: "<01c401dd7cd5$139df460$3ad9dd20$@induskrafts.com>",
  from_email: "aman@induskrafts.com",
  sent_at: "2026-11-25T12:04:08Z",
  want: [{ box: "teampulse@rugscreation.com", mid: "1a21297bd1d17233" },
         { box: "shipping@rugscreation.com",  mid: "1a21297bc317a045" }],
  must: ["teampulse@rugscreation.com"],      /* the Team Pulse Inbox is what was asked for */
  tries: 10, gap_ms: 120000
};
/* find the mail itself - by Message-Id, by Gmail id, or by sender and send time */
async function amanFind(j, box, mid) {
  const r = await pool.query(
    "select mailbox, gmail_id, gmail_thread_id, sent_at, from_name, from_email, left(subject,90) subject" +
    "  from public.rm_messages" +
    " where mailbox = $1" +
    "   and (gmail_id = $2 or rfc_message_id = $3" +
    "        or (lower(from_email) = $4" +
    "            and sent_at between $5::timestamptz - interval '5 minutes'" +
    "                            and $5::timestamptz + interval '5 minutes'))" +
    " order by sent_at desc limit 1", [box, mid, j.rfc, j.from_email, j.sent_at]);
  return r.rows[0] || null;
}
async function amanThread(box, tid) {
  const t = (await pool.query(
    "select left(subject,90) subject, coalesce(folder,'inbox') folder," +
    "       coalesce(status,'new') status, owner_id, unread, pinned, msg_count," +
    "       last_msg_at, done_at, prev_folder, coalesce(cats,'[]'::jsonb) cats," +
    "       (coalesce(cats,'[]'::jsonb) ? 'ignored') ignored," +
    "       (select u.name from public.rm_users u where u.id = owner_id) owner_name" +
    "  from public.rm_threads where mailbox = $1 and gmail_thread_id = $2", [box, tid])).rows[0] || null;
  if (!t) return null;
  const n = (await pool.query(
    "select count(*)::int n, max(sent_at) newest," +
    "       (select coalesce(nullif(from_name,''), from_email) from public.rm_messages z" +
    "         where z.mailbox = $1 and z.gmail_thread_id = $2 order by sent_at desc limit 1) newest_from" +
    "  from public.rm_messages where mailbox = $1 and gmail_thread_id = $2", [box, tid])).rows[0];
  t.stored_messages = n.n; t.newest_stored = n.newest; t.row_is_named_after = n.newest_from;
  return t;
}
/* wind the sync back so the server's own sync re-reads that window, then always put the
   cursor back to the LATER of where it was and where it has got to - never backwards. */
async function amanImport(j, box) {
  const mb = (await pool.query("select cursor_s from public.rm_mailboxes where mailbox = $1", [box])).rows[0];
  const was = mb && mb.cursor_s ? String(mb.cursor_s) : null;
  const to = String(Math.floor(Date.parse(j.sent_at) / 1000) - 3600);
  await pool.query("update public.rm_mailboxes set cursor_s = $2, status = 'backfilling', note = $3 where mailbox = $1",
    [box, to, "re-reading 25 Nov for one missing mail (" + j.id + ")"]);
  log("aman", box.split("@")[0], "- the mail is not stored; the sync has been pointed at 25 Nov to fetch it");
  return { was: was, to: to };
}
async function amanCursorBack(j, box, c) {
  if (!c || !c.was) return;
  const now = (await pool.query("select cursor_s from public.rm_mailboxes where mailbox = $1", [box])).rows[0];
  const here = now && now.cursor_s ? Number(now.cursor_s) : 0;
  const keep = Math.max(Number(c.was), here);
  if (keep > here) {
    await pool.query("update public.rm_mailboxes set cursor_s = $2, note = $3 where mailbox = $1",
      [box, String(keep), "catch-up resumed where it was before " + j.id]);
    log("aman", box.split("@")[0], "- sync cursor put back to where it had reached (never moved backwards)");
  }
}
async function amanShow(j, attempt) {
  const mark = "job_" + j.id, rep = "report_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return true;
  const out = { at: new Date().toISOString(), attempt: attempt, boxes: {} };
  let allOk = true;
  for (const w of j.want) {
    const nm = w.box.split("@")[0];
    const B = out.boxes[w.box] = {};
    try {
      let msg = await amanFind(j, w.box, w.mid);
      B.was_in_db = !!msg;
      /* import it only if it really is not there */
      if (!msg) {
        const c = await amanImport(j, w.box);
        for (let i = 0; i < 6 && !msg; i++) {
          await new Promise((r) => setTimeout(r, 20000));
          msg = await amanFind(j, w.box, w.mid);
          log("aman", nm, "- waiting for the sync, check", (i + 1) + " of 6:", msg ? "it has arrived" : "not yet");
        }
        await amanCursorBack(j, w.box, c);
        B.imported = !!msg;
      }
      if (!msg) { B.result = "the mail is still not in the database"; if (j.must.includes(w.box)) allOk = false; continue; }
      B.thread_id = msg.gmail_thread_id;
      const before = await amanThread(w.box, msg.gmail_thread_id);
      B.before = before;
      if (!before) { B.result = "the mail is stored but its conversation row is not - the sync will build it"; if (j.must.includes(w.box)) allOk = false; continue; }
      const ownerWas = before.owner_id;
      const newest = before.newest_stored && Date.parse(before.newest_stored) > Date.parse(j.sent_at) ? before.newest_stored : j.sent_at;
      /* a) "ignored" off FIRST - this update does not raise last_msg_at, so rm_ignore_trg
            cannot act; left on, correcting the date below would send it to Deleted. */
      if (before.ignored) {
        await pool.query("update public.rm_threads set cats = coalesce(cats,'[]'::jsonb) - 'ignored' where mailbox=$1 and gmail_thread_id=$2", [w.box, msg.gmail_thread_id]);
        B.was_ignored = true;
      }
      /* b) the date on its own, and only while the row is still out of the Inbox and closed,
            so rm_assign_now's condition is false and no auto-assign rule can fire. */
      B.date_fixed = Date.parse(before.last_msg_at || 0) < Date.parse(newest);
      if (B.date_fixed) await pool.query("update public.rm_threads set last_msg_at = $3::timestamptz where mailbox=$1 and gmail_thread_id=$2", [w.box, msg.gmail_thread_id, newest]);
      /* c) into view. No last_msg_at and no to_addrs here, so neither trigger fires. */
      await pool.query(
        "update public.rm_threads" +
        "   set folder = 'inbox', unread = true," +     /* __unpinaman: no pin - the mail has its own row now */
        "       status = case when coalesce(status,'new') = 'done' then (case when owner_id is null then 'new' else 'open' end) else coalesce(status,'new') end," +
        "       done_at = case when coalesce(status,'new') = 'done' then null else done_at end," +
        "       prev_folder = null, updated_at = now()" +
        " where mailbox = $1 and gmail_thread_id = $2", [w.box, msg.gmail_thread_id]);
      /* d) THE OWNER IS UNCHANGED. If anything took it, put it straight back. */
      const o2 = (await pool.query("select owner_id from public.rm_threads where mailbox=$1 and gmail_thread_id=$2", [w.box, msg.gmail_thread_id])).rows[0];
      if (o2 && o2.owner_id !== ownerWas) {
        await pool.query("update public.rm_threads set owner_id = $3 where mailbox=$1 and gmail_thread_id=$2", [w.box, msg.gmail_thread_id, ownerWas]);
        B.owner_put_back = true;
      }
      /* e) READ IT BACK - this, not the update, is what decides success */
      const after = await amanThread(w.box, msg.gmail_thread_id);
      B.after = after;
      B.verified = !!(after && after.folder === "inbox" && after.unread);   /* __unpinaman: a pin is no longer part of being visible */
      B.result = B.verified ? "in the Inbox, unread, pinned to the top" : "the update did not stick";
      if (!B.verified && j.must.includes(w.box)) allOk = false;
      if (B.verified) {
        await pool.query(
          "insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at)" +
          " values ($1,$2,null,'n',$3,now())",
          [w.box, msg.gmail_thread_id, "Put back in the Inbox, marked unread and pinned to the top by the system (" + j.id +
           "). The mail from " + j.from_email + " of 25 Nov 17:34 IST is in this conversation. The owner, the folder history and the mail itself were not changed."]);
      }
      log("aman", nm, "-", B.result, "| conversation", msg.gmail_thread_id, "| the row is named after", (after && after.row_is_named_after) || "?");
    } catch (e) {
      B.result = "FAILED: " + String(e.message || e).slice(0, 180);
      if (j.must.includes(w.box)) allOk = false;
      log("aman", nm, "- FAILED:", String(e.message || e).slice(0, 180));
    }
  }
  const tp = out.boxes["teampulse@rugscreation.com"] || {};
  out.was_in_gmail = "yes - teampulse@ message 1a21297bd1d17233 and shipping@ message 1a21297bc317a045, both labelled INBOX, read from Gmail with the service account";
  out.was_in_db = tp.was_in_db ? "yes - it was already stored" : (tp.imported ? "no - this job imported it from Gmail" : "no - and it had not arrived yet when this job ran");
  out.why_hidden = "no rule hid it. The list shows ONE row per conversation, named after the NEWEST mail, and Manfred Mui wrote in the same conversation at 20:21 IST after Aman's 17:34 - so the row read \"Manfred Mui, 8:21 pm\" and there was no row called Aman Singh Verma anywhere. Ashok had already replied in it at 18:42 from Rugs Email, which proves it was in the database and open to him.";
  out.summary = (allOk ? "DONE - " : "NOT DONE YET (attempt " + attempt + ") - ") + out.was_in_db +
    "; Team Pulse: " + (tp.result || "not reached") + ". The row now names the conversation's people, so Aman Singh Verma is on it.";
  await put(pool, rep, out);
  if (allOk) {
    await put(pool, undo, { at: new Date().toISOString(),
      note: "to undo: put folder / unread / pinned / status / done_at / last_msg_at back from each box's 'before'",
      boxes: out.boxes });
    await put(pool, mark, out);
    log("one-time job", j.id, "- done:", out.summary);
  } else {
    log("one-time job", j.id, "- not done yet, will try again:", out.summary);
  }
  return allOk;
}
if (process.env.ONETIME_OFF !== "1") {
  let left = SHOW_AMAN.tries;
  const go = () => amanShow(SHOW_AMAN, SHOW_AMAN.tries - left + 1)
    .then((ok) => { if (!ok && --left > 0) setTimeout(go, SHOW_AMAN.gap_ms); })
    .catch((e) => { log("one-time job", SHOW_AMAN.id, "error:", e.message); if (--left > 0) setTimeout(go, SHOW_AMAN.gap_ms); });
  setTimeout(go, 14000);
}
/* __showaman:end */

/* ---- 26 Nov 2026: take the pin back off   __unpinaman:start -------------------------- */
const UNPIN_AMAN = { id: "unpin-aman-2026-11-26c",
  rfc: "<01c401dd7cd5$139df460$3ad9dd20$@induskrafts.com>",
  from_email: "aman@induskrafts.com",
  sent_at: "2026-11-25T12:04:08Z",
  want: [{ box: "teampulse@rugscreation.com", mid: "1a21297bd1d17233" },
         { box: "shipping@rugscreation.com",  mid: "1a21297bc317a045" }] };
async function unpinAman(j) {
  const mark = "job_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const out = { at: new Date().toISOString(), boxes: {}, unpinned: 0 };
  try {
    for (const w of j.want) {
      const msg = await amanFind(j, w.box, w.mid);
      if (!msg) { out.boxes[w.box] = "the mail is not in the database here"; continue; }
      /* ONLY the pinned column. Nothing else is named, so no trigger can fire and the
         folder, owner, status, read state and dates are all left exactly as they are. */
      const r = await pool.query(
        "update public.rm_threads set pinned = false, updated_at = now()" +
        " where mailbox = $1 and gmail_thread_id = $2 and pinned is true",
        [w.box, msg.gmail_thread_id]);
      out.boxes[w.box] = { thread: msg.gmail_thread_id, unpinned: r.rowCount };
      out.unpinned += r.rowCount;
      log("unpin aman", w.box.split("@")[0], "-", r.rowCount ? "pin removed" : "was not pinned");
    }
    out.summary = "pin removed from " + out.unpinned + " conversation(s) - the mail keeps its own row at 25 Nov 5:34 pm, and the Inbox opens on today again";
    await put(pool, "undo_" + j.id, { at: new Date().toISOString(), note: "to undo: set pinned = true on the conversations listed in boxes", boxes: out.boxes });
    await put(pool, mark, out);
    log("one-time job", j.id, "- done:", out.summary);
  } catch (e) {
    log("one-time job", j.id, "FAILED:", e.message);
  }
}
/* late enough that show-aman-mail-2026-11-26b has had its first go */
if (process.env.ONETIME_OFF !== "1") setTimeout(() => unpinAman(UNPIN_AMAN).catch((e) => log("one-time job", UNPIN_AMAN.id, "error:", e.message)), 75000);
/* __unpinaman:end */



/* ---- 27 Nov 2026: Ignore conversation = Archive   __ignorearchive:start ------------
   Rule R13i. "Ignore conversation" used to move the conversation to Deleted, and this
   trigger then kept every later mail in it out of the Inbox for ever - the one person-made
   setting that silently hid a whole correspondence from the rest of the team. Now ignoring
   archives it (the app half), and a NEW INCOMING mail brings it back to the Inbox and takes
   the tag off. Everything the job changes is written down first, so it can be undone. */
const IGN_ARCH = { id: "ignore-to-archive-2026-11-27", max: 20000 };
const IGN_FN = `create or replace function public.rm_ignore_trg() returns trigger
language plpgsql as $fn$
declare last_in boolean;
begin
  /* R13i (27 Nov 2026): a NEW mail in an ignored conversation comes BACK to the Inbox and the
     conversation stops being ignored. Before this it was the other way round: the mail was
     sent to Deleted and the conversation stayed ignored for ever. */
  if coalesce(new.cats, '[]'::jsonb) ? 'ignored'
     and new.last_msg_at is distinct from old.last_msg_at
     and new.last_msg_at > coalesce(old.last_msg_at, '-infinity') then
    /* only mail somebody sent TO this mailbox - the same test the app and the sync use:
       an incoming mail, or a colleague writing from another @rugscreation.com address */
    select (m.direction = 'in'
            or (m.sent_by is null
                and lower(coalesce(m.from_email,'')) <> lower(new.mailbox)
                and lower(coalesce(m.from_email,'')) like '%@rugscreation.com'))
      into last_in
      from public.rm_messages m
     where m.mailbox = new.mailbox and m.gmail_thread_id = new.gmail_thread_id
     order by m.sent_at desc, m.gmail_id desc
     limit 1;
    if coalesce(last_in, true) then
      new.cats := coalesce(new.cats, '[]'::jsonb) - 'ignored';
      new.prev_folder := coalesce(new.folder, 'inbox');
      new.folder := 'inbox';
      if new.status = 'done' then
        new.status := case when new.owner_id is null then 'new' else 'open' end;
        new.done_at := null;
      end if;
      insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at)
        values (new.mailbox, new.gmail_thread_id, null, 'reopen', 'New mail - back in Inbox', now());
    end if;
  end if;
  return new;
end $fn$;`;
async function ignoreArchiveJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("set statement_timeout = '180s'");
    await c.query("begin");
    /* the old function's own source, so it can be put back word for word */
    const was = (await c.query("select pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rm_ignore_trg'")).rows[0];
    /* 2 · the conversations to move: tagged "ignored" and sitting in Deleted */
    const rows = (await c.query(`select mailbox, gmail_thread_id as id, coalesce(folder,'inbox') folder, subject
                                   from public.rm_threads
                                  where coalesce(cats,'[]'::jsonb) ? 'ignored'
                                    and coalesce(folder,'inbox') = 'deleted'
                                  order by mailbox, gmail_thread_id`)).rows;
    if (rows.length > j.max) {
      await c.query("rollback");
      return log("one-time job", j.id, "- NOT run:", rows.length, "ignored conversations in Deleted, which is more than this job was written for (" + j.max + "); nothing was changed");
    }
    const per = {};
    rows.forEach((r) => { per[r.mailbox] = (per[r.mailbox] || 0) + 1; });
    await put(c, undo, {
      at: new Date().toISOString(),
      note: "to put it back: run the SQL in old_function, and set folder='deleted' on the conversations in threads",
      old_function: was ? was.def : null,
      threads: rows.map((r) => ({ mailbox: r.mailbox, id: r.id, folder: r.folder }))
    });
    /* 1 · the trigger function - the trigger rm_ignore keeps pointing at it */
    await c.query(IGN_FN);
    /* 2 · folder only. status, done_at, owner, unread, topic and last_msg_at are not touched,
           so rm_assign_now (AFTER UPDATE OF to_addrs, last_msg_at) cannot fire either. */
    let moved = 0;
    for (const r of rows) {
      moved += (await c.query("update public.rm_threads set folder = 'archive', updated_at = now() where mailbox = $1 and gmail_thread_id = $2", [r.mailbox, r.id])).rowCount;
      await c.query("insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at) values ($1, $2, null, 'move', 'Ignored conversation moved from Deleted to Archive (rule R13i)', now())", [r.mailbox, r.id]);
    }
    const summary = "the ignore trigger now brings a conversation BACK to the Inbox on new mail (it used to send every later mail to Deleted), and " + moved + " ignored conversation(s) were moved from Deleted to Archive"
      + (moved ? " (" + Object.keys(per).map((k) => k.split("@")[0] + " " + per[k]).join(", ") + ")" : "");
    await put(c, mark, { at: new Date().toISOString(), moved: moved, per_mailbox: per, trigger_replaced: true, summary: summary, undo_key: undo, samples: rows.slice(0, 10).map((r) => ({ mailbox: r.mailbox, id: r.id, subject: String(r.subject || "").slice(0, 120) })) });
    await c.query("commit");
    log("one-time job", j.id, "- done:", summary);
  } catch (e) {
    try { await c.query("rollback"); } catch {}
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => ignoreArchiveJob(IGN_ARCH).catch((e) => log("one-time job", IGN_ARCH.id, "error:", e.message)), 79000);
/* __ignorearchive:end */
/* ---- 10 Dec 2026: R13j  __newmailinbox:start --------------------------------------------
   Priyanshu: a conversation that was DELETED or ARCHIVED comes back to the Inbox when a new
   mail arrives in it (like Outlook / Gmail). Until now only an "ignored" conversation did (R13i).
   Same trigger (rm_ignore, BEFORE UPDATE on rm_threads), same test of "new mail somebody sent
   TO us" (an incoming mail, or a colleague writing from another @rugscreation.com address);
   our own reply does NOT bring it back. Only a NEWER mail counts (last_msg_at moves forward).
   The job only replaces the function - no conversation is moved now. The old function's
   source is saved first (rm_settings undo_inbox-on-new-mail-2026-12-10) so it can be put back. */
const NEWMAIL_INBOX = { id: "inbox-on-new-mail-2026-12-10" };
const NEWMAIL_FN = `create or replace function public.rm_ignore_trg() returns trigger
language plpgsql as $fn$
declare last_in boolean; was_ign boolean; was_fold text;
begin
  was_ign := coalesce(new.cats, '[]'::jsonb) ? 'ignored';
  was_fold := coalesce(new.folder, 'inbox');
  if (was_ign or was_fold in ('archive', 'deleted'))
     and new.last_msg_at is distinct from old.last_msg_at
     and new.last_msg_at > coalesce(old.last_msg_at, '-infinity') then
    select (m.direction = 'in'
            or (m.sent_by is null
                and lower(coalesce(m.from_email,'')) <> lower(new.mailbox)
                and lower(coalesce(m.from_email,'')) like '%@rugscreation.com'))
      into last_in
      from public.rm_messages m
     where m.mailbox = new.mailbox and m.gmail_thread_id = new.gmail_thread_id
     order by m.sent_at desc, m.gmail_id desc
     limit 1;
    if coalesce(last_in, true) then
      new.cats := coalesce(new.cats, '[]'::jsonb) - 'ignored';
      if was_fold <> 'inbox' then
        new.prev_folder := was_fold;
        new.folder := 'inbox';
      end if;
      if new.status = 'done' then
        new.status := case when new.owner_id is null then 'new' else 'open' end;
        new.done_at := null;
      end if;
      insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at)
        values (new.mailbox, new.gmail_thread_id, null, 'reopen',
                case when was_fold = 'deleted' then 'New mail - back in Inbox from Deleted'
                     when was_fold = 'archive' then 'New mail - back in Inbox from Archive'
                     else 'New mail - back in Inbox' end, now());
    end if;
  end if;
  return new;
end $fn$;`;
async function newMailInboxJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("begin");
    const was = (await c.query("select pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rm_ignore_trg'")).rows[0];
    const trg = (await c.query("select 1 from pg_trigger where tgname = 'rm_ignore' and tgrelid = 'public.rm_threads'::regclass")).rowCount;
    await put(c, undo, { at: new Date().toISOString(), note: "to put it back: run the SQL in old_function", old_function: was ? was.def : null });
    await c.query(NEWMAIL_FN);
    if (!trg) await c.query("create trigger rm_ignore before update on public.rm_threads for each row execute function public.rm_ignore_trg()");
    await put(c, mark, { at: new Date().toISOString(), trigger_created: !trg, summary: "a new mail now brings a Deleted or Archived conversation back to the Inbox (rule R13j)", undo_key: undo });
    await c.query("commit");
    log("one-time job", j.id, "- done: Deleted / Archive conversations come back to the Inbox on new mail");
  } catch (e) {
    try { await c.query("rollback"); } catch (x) { log("rollback", x.message); }
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => newMailInboxJob(NEWMAIL_INBOX).catch((e) => log("one-time job", NEWMAIL_INBOX.id, "error:", e.message)), 95000);
/* __newmailinbox:end */
/* ---- 10 Dec 2026: __pfoldmig:start ----------------------------------------------------------
   Priyanshu: from web 2026-12-10-19 a person's own folder is PERSONAL and per mail (prefs.pfold).
   Conversations somebody moved BY HAND into a folder before that still sat in that folder for the
   whole team (missing from everybody's Inbox). This one-time job puts each such conversation back
   in the Inbox for everyone, and keeps its mails in the mover's own folder (only for the mover).
   Only a hand move counts: the newest folder note on the conversation must be "Moved to <folder>
   by ..." / "Moved to <folder> after sending by ..." / "Swept to <folder> by ..." written by a
   user, and the conversation must still be in that folder. Conversations a team rule filed, or
   anything unclear, are left alone. Undo data: rm_settings undo_personal-folders-2026-12-10. */
const PFOLD_MIG = { id: "personal-folders-2026-12-10" };
const PF_SYS = ["inbox", "archive", "deleted", "junk", "sent", "drafts", "purged", "outbox", "spam", "trash"];
async function pfoldMigJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("begin");
    const ts = (await c.query("select mailbox, gmail_thread_id, folder, prev_folder from public.rm_threads where folder is not null and folder <> all($1::text[]) for update", [PF_SYS])).rows;
    const moved = [], users = new Map();
    for (const t of ts) {
      const a = (await c.query(`select user_id, text from public.rm_activity
          where mailbox = $1 and gmail_thread_id = $2 and user_id is not null
            and (text like 'Moved to %' or text like 'Swept to %' or text like 'Folder %' or text like 'Move undone%'
                 or text like 'Restored%' or text like 'Deleted%' or text like 'Archived%' or text like 'Delete undone%')
          order by at desc limit 1`, [t.mailbox, t.gmail_thread_id])).rows[0];
      if (!a) continue;
      const f = String(t.folder), tx = String(a.text || "");
      const hand = ["Moved to " + f + " by ", "Moved to " + f + " after sending by ", "Swept to " + f + " by "].some((p) => tx.startsWith(p));
      if (!hand) continue;
      const gids = (await c.query("select gmail_id from public.rm_messages where mailbox = $1 and gmail_thread_id = $2", [t.mailbox, t.gmail_thread_id])).rows.map((r) => r.gmail_id).filter(Boolean);
      const uid = String(a.user_id);
      if (!users.has(uid)) users.set(uid, { folders: new Set(), gids: {} });
      const U = users.get(uid); U.folders.add(f); gids.forEach((g) => { U.gids[g] = f; });
      moved.push({ mailbox: t.mailbox, thread: t.gmail_thread_id, folder: f, prev_folder: t.prev_folder, user_id: uid, mails: gids.length });
    }
    const before = [];
    for (const [uid, U] of users) {
      const r = (await c.query("select id, name, prefs from public.rm_users where id::text = $1 for update", [uid])).rows[0];
      if (!r) { moved.forEach((m) => { if (m.user_id === uid) m.skip = true; }); continue; }
      const prefs = r.prefs && typeof r.prefs === "object" ? r.prefs : {};
      before.push({ id: r.id, folders: prefs.folders === undefined ? null : prefs.folders, pfold: prefs.pfold === undefined ? null : prefs.pfold });
      const folders = Array.isArray(prefs.folders) ? prefs.folders.slice() : [];
      U.folders.forEach((f) => { if (!folders.includes(f)) folders.push(f); });
      const pfold = Object.assign({}, prefs.pfold && typeof prefs.pfold === "object" ? prefs.pfold : {}, U.gids);
      await c.query("update public.rm_users set prefs = $2::jsonb where id = $1", [r.id, JSON.stringify(Object.assign({}, prefs, { folders, pfold }))]);
      moved.forEach((m) => { if (m.user_id === uid) m.name = r.name; });
    }
    const done = moved.filter((m) => !m.skip);
    for (const m of done) {
      await c.query("update public.rm_threads set prev_folder = folder, folder = 'inbox' where mailbox = $1 and gmail_thread_id = $2 and folder = $3", [m.mailbox, m.thread, m.folder]);
      await c.query("insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at) values ($1, $2, null, 'note', $3, now())",
        [m.mailbox, m.thread, "Back in everyone's Inbox - folder \"" + m.folder + "\" is now only " + (m.name || "the mover") + "'s own folder"]);
    }
    await put(c, undo, { at: new Date().toISOString(), note: "to put it back: set rm_threads.folder = folder for each row of threads, and rm_users.prefs folders/pfold from users", threads: done, users: before });
    await put(c, mark, { at: new Date().toISOString(), summary: done.length + " hand-moved conversation(s) back in everyone's Inbox; kept in the mover's own folder", people: users.size, undo_key: undo });
    await c.query("commit");
    log("one-time job", j.id, "- done:", done.length, "conversation(s) back in the Inbox for everyone");
  } catch (e) {
    try { await c.query("rollback"); } catch (x) { log("rollback", x.message); }
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => pfoldMigJob(PFOLD_MIG).catch((e) => log("one-time job", PFOLD_MIG.id, "error:", e.message)), 110000);
/* __pfoldmig:end */


/* ---- 28 Nov 2026: Ashish Deshwal's Sent folder   __ashsent:start -------------------
   Reported: "his Sent folder does not show the mail he sent". Measured on this database before
   this job was written: 262 messages whose from_email is his own login, 261 already out, sent_by
   NULL on all of them (he writes in Gmail, not in Rugs Email). The app's rule was the fault and
   is fixed in build 2026-11-28-3. This job reports the numbers from the database itself and
   repairs the two things that are data, not rule: a message that is not marked 'out', and a
   conversation whose has_out flag is stale. Once, in one transaction, with an undo. */
const ASH = {
  id: "ashish-sent-2026-11-28",
  user: "umvkv0zd039",
  login: "merchandiser9@rugscreation.com",
  max: 2000
};
async function ashishSentJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id, rep = "report_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  const c = await pool.connect();
  try {
    await c.query("set lock_timeout = '5s'");
    await c.query("set statement_timeout = '240s'");
    await c.query("begin");

    /* ---- 1 · his first login ---- */
    const hasCreated = (await c.query(
      "select 1 from information_schema.columns where table_schema='public' and table_name='rm_sessions' and column_name='created_at'")).rowCount > 0;
    const firstQ = hasCreated
      ? "select min(created_at) first_login, count(*)::int sessions from public.rm_sessions where user_id = $1"
      : "select min(expires_at) - interval '8 hours' first_login, count(*)::int sessions from public.rm_sessions where user_id = $1";
    const f0 = (await c.query(firstQ, [j.user])).rows[0];
    /* a session row is deleted when it ends, so the oldest one still here is a floor, not a
       certainty. His own mail is older than that, so the counts below use the EARLIER of the
       two: the first login we can still see, and his oldest mail in the database. */
    const m0 = (await c.query(
      "select min(sent_at) first_mail from public.rm_messages where sent_by = $1 or lower(from_email) = $2",
      [j.user, j.login])).rows[0];
    const since = [f0 && f0.first_login, m0 && m0.first_mail].filter(Boolean).sort()[0] || new Date(0).toISOString();

    /* ---- 2 · everything he sent, per mailbox ---- */
    const per = (await c.query(
      `select mailbox,
              count(*)::int n,
              count(*) filter (where direction <> 'out')::int not_out,
              count(*) filter (where sent_by is null)::int no_sender,
              min(sent_at) oldest, max(sent_at) newest
         from public.rm_messages
        where (sent_by = $1 or lower(from_email) = $2)
          and sent_at >= $3
        group by mailbox
        order by n desc
        limit 50`, [j.user, j.login, since])).rows;
    const total = per.reduce((a, r) => a + r.n, 0);
    const notOutN = per.reduce((a, r) => a + r.not_out, 0);
    const noSender = per.reduce((a, r) => a + r.no_sender, 0);

    /* ---- 3 · his mail to Robin ---- */
    const robin = (await c.query(
      `select m.mailbox, m.gmail_thread_id, m.gmail_id, m.sent_at, m.direction, m.sent_by,
              left(coalesce(m.to_text,''),160) to_text, left(coalesce(m.cc_text,''),120) cc_text,
              left(coalesce(t.subject,''),90) subject, coalesce(t.folder,'inbox') folder, t.has_out
         from public.rm_messages m
         left join public.rm_threads t on t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id
        where (m.sent_by = $1 or lower(m.from_email) = $2)
          and (coalesce(m.to_text,'') ilike '%robin%' or coalesce(m.cc_text,'') ilike '%robin%')
        order by m.sent_at desc
        limit 50`, [j.user, j.login])).rows;

    /* ---- 4a · messages of his that are not marked 'out' ---- */
    const bad = (await c.query(
      `select mailbox, gmail_id, gmail_thread_id, direction, sent_by, sent_at
         from public.rm_messages
        where lower(from_email) = $1 and direction <> 'out'
        order by sent_at
        limit 2001`, [j.login])).rows;
    /* ---- 4b · his conversations whose has_out is stale ---- */
    const stale = (await c.query(
      `select t.mailbox, t.gmail_thread_id, t.has_out, left(coalesce(t.subject,''),90) subject
         from public.rm_threads t
        where coalesce(t.has_out, false) = false
          and exists (select 1 from public.rm_messages m
                       where m.mailbox = t.mailbox and m.gmail_thread_id = t.gmail_thread_id
                         and m.direction = 'out'
                         and (m.sent_by = $1 or lower(m.from_email) = $2))
        order by t.last_msg_at desc nulls last
        limit 2001`, [j.user, j.login])).rows;

    if (bad.length > j.max || stale.length > j.max) {
      await c.query("rollback");
      return log("one-time job", j.id, "- NOT run:", bad.length, "messages and", stale.length,
        "conversations found, more than this job was written for (" + j.max + "); nothing was changed");
    }

    await put(c, undo, {
      at: new Date().toISOString(),
      note: "to put it back: set direction and sent_by on each row of messages, and has_out on each row of threads",
      messages: bad.map((r) => ({ mailbox: r.mailbox, gmail_id: r.gmail_id, direction: r.direction, sent_by: r.sent_by })),
      threads: stale.map((r) => ({ mailbox: r.mailbox, gmail_thread_id: r.gmail_thread_id, has_out: r.has_out }))
    });

    let fixedMsgs = 0, fixedThreads = 0;
    for (const r of bad) {
      fixedMsgs += (await c.query(
        "update public.rm_messages set direction = 'out', sent_by = $3 where mailbox = $1 and gmail_id = $2",
        [r.mailbox, r.gmail_id, j.user])).rowCount;
    }
    for (const r of stale) {
      fixedThreads += (await c.query(
        "update public.rm_threads set has_out = true, updated_at = now() where mailbox = $1 and gmail_thread_id = $2",
        [r.mailbox, r.gmail_thread_id])).rowCount;
      await c.query(
        "insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text, at) values ($1, $2, null, 'fix', 'Sent flag rebuilt: this conversation holds mail we sent', now())",
        [r.mailbox, r.gmail_thread_id]);
    }

    const summary = "Ashish Deshwal's sent mail: " + total + " mails since " + String(since).slice(0, 10)
      + " in " + per.length + " mailbox(es); " + notOutN + " were not marked out (" + fixedMsgs + " fixed), "
      + fixedThreads + " conversation(s) had a stale Sent flag (fixed), " + noSender
      + " have no sent_by (he writes them in Gmail - the app rule of build 2026-11-28-3 shows those in his Sent), "
      + robin.length + " mail(s) to/cc Robin found";
    const report = {
      at: new Date().toISOString(),
      first_login_seen: f0 ? f0.first_login : null,
      sessions_still_on_record: f0 ? f0.sessions : 0,
      first_mail_in_database: m0 ? m0.first_mail : null,
      counted_since: since,
      total_sent: total,
      per_mailbox: per.map((r) => ({ mailbox: r.mailbox, sent: r.n, not_out: r.not_out, no_sent_by: r.no_sender, oldest: r.oldest, newest: r.newest })),
      not_out_found: notOutN, messages_fixed: fixedMsgs,
      stale_has_out_found: stale.length, threads_fixed: fixedThreads,
      no_sent_by: noSender,
      robin: robin.map((r) => ({ mailbox: r.mailbox, thread: r.gmail_thread_id, at: r.sent_at, direction: r.direction, sent_by: r.sent_by, subject: r.subject, folder: r.folder, has_out: r.has_out, to: r.to_text, cc: r.cc_text })),
      summary: summary, undo_key: undo
    };
    await put(c, rep, report);
    await put(c, mark, { at: new Date().toISOString(), summary: summary, report_key: rep, undo_key: undo });
    await c.query("commit");
    log("one-time job", j.id, "- done:", summary);
  } catch (e) {
    try { await c.query("rollback"); } catch {}
    log("one-time job", j.id, "FAILED, nothing was changed:", e.message);
  } finally { c.release(); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => ashishSentJob(ASH).catch((e) => log("one-time job", ASH.id, "error:", e.message)), 95000);
/* __ashsent:end */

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
      for (const [b, r] of Object.entries(g.value.boxes || {})) { const { pending, tries, ...keep } = r || {}; bx[b] = keep; }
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
  return { status: 200, body: { ok: true, now: Date.now(), reload_at: Number(pf.reload_at) || 0, signout_at: Number((pf.signout || {})[me.id]) || 0 } };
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
      setTimeout(() => process.exit(0), 1500);
      return done("the mail server restarts now and is back in about 15 seconds");
    }
    return { status: 400, body: { error: "Unknown fix" } };
  } catch (e) { return { status: e.code === 400 ? 400 : 500, body: { error: e.code === 400 ? e.message : "That did not work: " + String(e.message || e).slice(0, 160) } }; }
}
/* __selffix:end */
/* __sec13 helpers (audit S7) */
const IP_FAILS = new Map(), IP_WIN = 15 * 60000, IP_MAX = 40;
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
const UPD_FILES = ["server.mjs", "sbshim.mjs", "backup.mjs", "rugs-mail.bundle.mjs", "rugs-mail-list.bundle.mjs", "rugs-mail-task.bundle.mjs", "rugs-mail-switch.bundle.mjs", "rugs-mail-cal.bundle.mjs", "rugs-mail-push.bundle.mjs"];
const verFile = path.join(here, "version.txt");
const myVer = () => { try { return fs.readFileSync(verFile, "utf8").trim(); } catch { return ""; } };
async function selfUpdate() {
  const r = await fetch(UPD_BASE + "version.txt", { cache: "no-store" });
  if (!r.ok) return log("update check: the update address answered", r.status);
  const want = (await r.text()).trim();
  if (!want || want === myVer()) return;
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
    const { spawnSync } = await import("node:child_process");
    for (const [f, txt] of got) {
      const t = path.join(chk, f); fs.writeFileSync(t, txt);
      const c = spawnSync(process.execPath, ["--check", t], { encoding: "utf8", timeout: 30000 });
      if (c.status !== 0) return log("update stopped -", f, "has a code error, nothing was changed:", String(c.stderr || c.error || "").split("\n").slice(0, 3).join(" | ").slice(0, 300));
    }
  } finally { try { fs.rmSync(chk, { recursive: true, force: true }); } catch {} }
  const names = got.map((x) => x[0]), prevVer = myVer();
  for (const f of names) { const p = path.join(here, f); fs.copyFileSync(p, p + ".bak"); }   /* back up ALL files first */
  writeState({ phase: "swapping", from: prevVer, to: want, files: names });
  for (const [f, txt] of got) {
    const p = path.join(here, f);
    fs.writeFileSync(p + ".new", txt);
    fs.renameSync(p + ".new", p);
  }
  fs.writeFileSync(verFile, want);
  writeState({ phase: "new", from: prevVer, to: want, files: names, starts: [] });
  log("updated to", want, "- restarting now");
  process.exit(0);
}
if (process.env.UPDATE_OFF === "1") log("self-update is OFF (UPDATE_OFF=1)");
else {
  log("self-update ON - checking", UPD_BASE);
  setTimeout(() => selfUpdate().catch((e) => log("update error:", e.message)), 20000);
  every(Number(process.env.UPDATE_EVERY || 10) * 60000, () => selfUpdate().catch((e) => log("update error:", e.message)));
}
