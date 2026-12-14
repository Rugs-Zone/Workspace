// 13 Dec 2026: security fixes from the 12 Dec audit (__sec13): S7 sign-in lock per ID + address and one answer,
// S6 Switch ID written down + no signature/password/shared-setting change while switched, S10 shared settings,
// S11 presence needs access, S12 Gmail ids checked. Runs the REAL server bundles against a throw-away Postgres.
// TEST_PG=postgres://user:pw@host/db  (pg must be resolvable from server/local-server)  node server/test-sec13.mjs
import fs from "node:fs";
import crypto from "node:crypto";
if (!process.env.TEST_PG) { console.log("SKIP - set TEST_PG to a throw-away Postgres"); process.exit(0); }
process.env.DATABASE_URL = process.env.TEST_PG;
const pg = (await import("./local-server/node_modules/pg/lib/index.js")).default;
const pool = new pg.Pool({ connectionString: process.env.TEST_PG });
await pool.query(`drop table if exists rm_settings, rm_sessions, rm_users, rm_login_attempts, rm_departments, rm_activity, rm_threads, rm_presence cascade;
 create table rm_settings (key text primary key, value jsonb, updated_at timestamptz default now());
 create table rm_departments (id text primary key, name text, mailbox text, track_from timestamptz, created_at timestamptz default now());
 create table rm_users (id text primary key, name text, login text, role text, active boolean default true, pass_hash text, must_change boolean default false,
   dept_id text, access jsonb default '{}', perm jsonb default '{}', prefs jsonb default '{}', profile jsonb, signature text, on_leave boolean default false, created_at timestamptz default now());
 create table rm_sessions (token_hash text primary key, user_id text, expires_at timestamptz default now() + interval '14 days', switched_by text);
 create table rm_login_attempts (login text primary key, fails int default 0, locked_until timestamptz);
 create table rm_activity (id bigserial primary key, mailbox text, gmail_thread_id text, user_id text, kind text, text text, at timestamptz default now());
 create table rm_threads (mailbox text, gmail_thread_id text, dept_id text, primary key (mailbox, gmail_thread_id));
 create table rm_presence (mailbox text, gmail_thread_id text, user_id text, at timestamptz, primary key (mailbox, gmail_thread_id, user_id));
 create or replace function rm_check_password(p_login text, p_pw text) returns text language sql as $$ select id from rm_users where lower(login)=lower(p_login) and active and pass_hash = p_pw $$;
 create or replace function rm_login_fail(p_login text) returns timestamptz language plpgsql as $$ declare n int; begin
   insert into rm_login_attempts (login, fails) values (p_login, 1) on conflict (login) do update set fails = rm_login_attempts.fails + 1 returning fails into n;
   if n >= 5 then update rm_login_attempts set locked_until = now() + interval '15 minutes', fails = 0 where login = p_login; return now() + interval '15 minutes'; end if; return null; end $$;
 insert into rm_departments values ('d1','Team Alpha','alpha@x.com',null,now()), ('d2','Team Beta','beta@x.com',null,now());
 insert into rm_users (id,name,login,role,pass_hash,dept_id) values ('adm','Priyanshu','marketing@x.com','Admin','good',null),
   ('mgr','Jagjit','mgr@x.com','Manager','good','d1'), ('m1','Jatin','merch@x.com','Member','good','d1'), ('m2','Gulab','beta1@x.com','Member','good','d2');
 insert into rm_threads values ('alpha@x.com','T1','d1');`);
const H = {}; let loading = "";
globalThis.Deno = { env: { get: (k) => process.env[k] }, serve: (h) => { H[loading] = h; } };
for (const [n, f] of [["main", "rugs-mail.bundle.mjs"], ["switch", "rugs-mail-switch.bundle.mjs"]]) { loading = n; await import("./local-server/" + f); }
const call = async (fn, body) => { const r = await H[fn](new Request("http://localhost/", { method: "POST", body: JSON.stringify(body) })); return { status: r.status, j: await r.json().catch(() => ({})) }; };
const tok = async (uid, sw) => { const t = crypto.randomUUID(); await pool.query("insert into rm_sessions (token_hash,user_id,switched_by) values ($1,$2,$3)", [crypto.createHash("sha256").update(t).digest("hex"), uid, sw || null]); return t; };
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };

// ---- S7 sign-in
const bad1 = await call("main", { action: "login", login: "mgr@x.com", password: "x", __ip: "1.1.1.1" });
const bad2 = await call("main", { action: "login", login: "nobody@x.com", password: "x", __ip: "1.1.1.1" });
ok(bad1.status === 401 && bad2.status === 401 && bad1.j.error === bad2.j.error, "wrong password and unknown ID give the same answer");
await pool.query("update rm_users set active=false where id='m2'");
const bad3 = await call("main", { action: "login", login: "beta1@x.com", password: "x", __ip: "1.1.1.1" });
ok(bad3.status === 401 && bad3.j.error === bad1.j.error, "deactivated ID gives the same answer too");
await pool.query("update rm_users set active=true where id='m2'");
for (let i = 0; i < 5; i++) await call("main", { action: "login", login: "mgr@x.com", password: "x", __ip: "6.6.6.6" });
const lk = await call("main", { action: "login", login: "mgr@x.com", password: "good", __ip: "6.6.6.6" });
ok(lk.status === 429, "5 wrong from one address lock that ID from that address");
const other = await call("main", { action: "login", login: "mgr@x.com", password: "good", __ip: "10.0.0.5" });
ok(other.status === 200 && other.j.token, "the manager still signs in from the office address");
const rows = (await pool.query("select login from rm_login_attempts")).rows.map((r) => r.login);
ok(rows.some((l) => l === "mgr@x.com|6.6.6.6") && !rows.includes("mgr@x.com"), "lock row is kept per ID + address");
const noip = await call("main", { action: "login", login: "merch@x.com", password: "good" });
ok(noip.status === 200, "sign-in without an address (old runner) still works");

// ---- S6 Switch ID
const tAdm = await tok("adm");
const sw = await call("switch", { token: tAdm, id: "m1" });
ok(sw.status === 200 && sw.j.token, "admin switches into Jatin");
const log1 = (await pool.query("select text, user_id from rm_activity where kind='admin' and text like 'Switch ID:%'")).rows;
ok(log1.length === 1 && /Priyanshu opened Jatin's ID/.test(log1[0].text) && log1[0].user_id === "adm", "the switch is written down with both names");
const sig = await call("main", { action: "saveProfile", token: sw.j.token, signature: "hacked" });
ok(sig.status === 403, "signature cannot be changed in a switched session");
const lv = await call("main", { action: "saveProfile", token: sw.j.token, on_leave: true });
ok(lv.status === 200, "on-leave can still be set in a switched session");
const cp = await call("main", { action: "changePassword", token: sw.j.token, oldPassword: "good", newPassword: "newpass123" });
ok(cp.status === 403, "password cannot be changed in a switched session");
const ss = await call("main", { action: "saveSetting", token: sw.j.token, key: "alerts", value: [] });
ok(ss.status === 403, "shared setting refused in a switched session");
const own = await call("main", { action: "saveProfile", token: await tok("m1"), signature: "Jatin" });
ok(own.status === 200, "Jatin can still change his own signature");

// ---- S10 shared settings
ok((await call("main", { action: "saveSetting", token: await tok("m1"), key: "alerts", value: [] })).status === 403, "member cannot overwrite critical-issue keywords");
ok((await call("main", { action: "saveSetting", token: await tok("mgr"), key: "alerts", value: [{ name: "x", kw: "y" }] })).status === 200, "manager can still save keywords");
ok((await call("main", { action: "saveSetting", token: await tok("mgr"), key: "contacts_extra", value: [] })).status === 403, "manager cannot overwrite extra contacts");
ok((await call("main", { action: "saveSetting", token: tAdm, key: "contacts_extra", value: [] })).status === 200, "admin can");

// ---- S11 presence
ok((await call("main", { action: "presence", token: await tok("m2"), mailbox: "alpha@x.com", threadId: "T1", typing: true })).status === 403, "presence refused without access to that mailbox");
ok((await call("main", { action: "presence", token: await tok("m1"), mailbox: "alpha@x.com", threadId: "T1", typing: true })).status === 200, "presence works with access");

// ---- S12 ids
const at = await call("main", { action: "attachment", token: await tok("m1"), mailbox: "alpha@x.com", gmailId: "../../users/me/profile?x=", name: "a" });
ok(at.status === 400, "attachment: odd Gmail id refused before any Gmail call");
const im = await call("main", { action: "inlineImg", token: await tok("m1"), mailbox: "alpha@x.com", gmailId: "abc/def", cid: "x" });
ok(im.status === 400, "inlineImg: odd Gmail id refused");

// ---- server.mjs: per-address helpers and Switch ID list
const src = fs.readFileSync(new URL("./local-server/server.mjs", import.meta.url), "utf8");
const helpers = src.slice(src.indexOf("/* __sec13 helpers (audit S7) */"), src.indexOf("function ipBlocked"));
const blk = src.slice(src.indexOf("function ipBlocked"), src.indexOf("\n", src.indexOf("function ipBlocked")));
const mk = new Function("log", helpers + blk + "; return { clientIp, ipFail, ipBlocked, IP_FAILS };");
const S = mk(() => {});
ok(S.clientIp({ socket: { remoteAddress: "127.0.0.1" }, headers: { "cf-connecting-ip": "8.8.8.8" } }) === "8.8.8.8", "tunnel on this PC may name the real address");
ok(S.clientIp({ socket: { remoteAddress: "::ffff:192.168.1.9" }, headers: { "cf-connecting-ip": "8.8.8.8" } }) === "192.168.1.9", "an office PC cannot fake the address");
for (let i = 0; i < 39; i++) S.ipFail("9.9.9.9");
ok(!S.ipBlocked("9.9.9.9"), "39 wrong from one address: still allowed");
S.ipFail("9.9.9.9"); ok(S.ipBlocked("9.9.9.9") && !S.ipBlocked("1.2.3.4"), "40 wrong: that address paused, others not");
ok(/if \(loginIp && \(res\.status === 401 \|\| res\.status === 429\)\) ipFail\(loginIp\)/.test(src) && /pj\.__ip = loginIp;\s*\} else delete pj\.__ip;/.test(src), "server.mjs sets the address itself and counts failures");
const block = src.slice(src.indexOf("/* ---- 12 Dec 2026: Admin -> Server -> \"Fix it yourself\""), src.indexOf("/* __selffix:end */"));
const su = src.slice(src.indexOf("async function sessionUser("), src.indexOf("let readsReady"));
const fx = new Function("pool", "crypto", "fs", "path", "here", "log", "cut", "scrub", "cronCall", "inFlight", "process", "setTimeout", su + block + "; return { adminFix };")(pool, crypto, fs, null, "/x", () => {}, (x) => x, (x) => x, async () => {}, 0, process, setTimeout).adminFix;
{ const tMs = await tok("m1", "mgr"); const ms = await call("main", { action: "send", token: tMs, mailbox: "alpha@x.com", to: "a@b.com", subject: "x", body: "x" });
  ok(ms.status === 403 && /Switch ID/.test(ms.j.error || ""), "a manager in Switch ID cannot send as the member (S6)");
  const lg = (await pool.query("select text from rm_activity where text like '%tried to send%'")).rows;
  ok(lg.length === 1 && /Jagjit tried to send as Jatin/.test(lg[0].text), "the refused send is written down"); }
await call("main", { action: "send", token: "nope" });
const sl = await fx({ token: tAdm, kind: "switchLog" });
ok(sl.status === 200 && sl.body.switchLog.length === 2 && sl.body.switchLog.every((x) => /Jatin/.test(x.text)), "Admin -> Who used Switch ID lists the switch");
ok((await fx({ token: await tok("mgr"), kind: "switchLog" })).status === 403, "a manager cannot read that list");
await pool.query("insert into rm_login_attempts (login, locked_until) values ('merch@x.com|5.5.5.5', now() + interval '10 minutes')");
const ul = await fx({ token: tAdm, kind: "unlock", user: "m1" });
ok(ul.status === 200 && !(await pool.query("select 1 from rm_login_attempts where login like 'merch@x.com%'")).rowCount, "Unlock lifts the per-address locks too");

await pool.end();
console.log(fails ? fails + " FAILED" : "ALL PASS");
process.exit(fails ? 1 : 0);
