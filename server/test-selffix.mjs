// 12 Dec 2026: test for Admin -> Server -> "Fix it yourself" (__selffix in server/local-server/server.mjs).
// Needs a throw-away Postgres:  TEST_PG=postgres://user@host:port/db  PG_MOD=<folder with node_modules/pg>  node server/test-selffix.mjs
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { createRequire } from "node:module";
if (!process.env.TEST_PG) { console.log("SKIP - set TEST_PG to a throw-away Postgres"); process.exit(0); }
const req = createRequire(path.join(process.env.PG_MOD || process.cwd(), "x.js"));
const { Pool } = req("pg");
const pool = new Pool({ connectionString: process.env.TEST_PG });
const src = fs.readFileSync(new URL("./local-server/server.mjs", import.meta.url), "utf8");
const block = src.slice(src.indexOf("/* ---- 12 Dec 2026: Admin -> Server -> \"Fix it yourself\""), src.indexOf("/* __selffix:end */"));
const su = src.slice(src.indexOf("async function sessionUser("), src.indexOf("let readsReady"));
await pool.query(`drop table if exists rm_settings, rm_sessions, rm_users, rm_login_attempts;
  create table rm_settings (key text primary key, value jsonb, updated_at timestamptz default now());
  create table rm_users (id text primary key, name text, login text, role text, active boolean default true);
  create table rm_sessions (token_hash text primary key, user_id text, expires_at timestamptz default now() + interval '14 days', switched_by text);
  create table rm_login_attempts (login text primary key, locked_until timestamptz);
  insert into rm_users values ('adm','Priyanshu','marketing@x.com','Admin',true),('m1','Jatin','merch@x.com','Member',true);
  insert into rm_login_attempts values ('merch@x.com', now() + interval '10 minutes');`);
const H = (t) => crypto.createHash("sha256").update(t).digest("hex");
for (const [t, u, sw] of [["TADM", "adm", null], ["TMEM", "m1", null], ["TMEM2", "m1", null], ["TSW", "adm", "adm"]])
  await pool.query("insert into rm_sessions (token_hash, user_id, switched_by) values ($1,$2,$3)", [H(t), u, sw]);
const logs = []; let crons = []; let up = 50;
const fakeProcess = { uptime: () => up, exit: () => logs.push("EXIT"), execPath: process.execPath, env: {} };
const mk = new Function("pool", "crypto", "fs", "path", "here", "log", "cut", "scrub", "cronCall", "inFlight", "process", "setTimeout",
  su + block + "; return { adminFix, pageFlags };");
const { adminFix, pageFlags } = mk(pool, crypto, fs, path, "/nonexistent", (...a) => logs.push(a.join(" ")), (x) => x, (x) => x,
  async (a) => { crons.push(a); await new Promise((r) => setTimeout(r, 30)); }, 0, fakeProcess, (f, ms) => (ms > 100000 ? 0 : setTimeout(f, ms)));
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
let r = await adminFix({ token: "TMEM", kind: "reloadAll" }); ok(r.status === 403, "member is refused");
r = await adminFix({ token: "TSW", kind: "reloadAll" }); ok(r.status === 403, "Switch ID session is refused");
r = await adminFix({ token: "nope", kind: "reloadAll" }); ok(r.status === 403, "no sign-in is refused");
r = await pageFlags({ token: "TMEM" }); ok(r.status === 200 && r.body.reload_at === 0 && r.body.signout_at === 0, "pageFlags empty at start");
r = await adminFix({ token: "TADM", kind: "reloadAll" }); ok(r.status === 200, "admin: refresh everyone");
r = await pageFlags({ token: "TMEM" }); ok(r.body.reload_at > Date.now() - 5000, "member's app sees the refresh");
r = await pageFlags({ token: "bad" }); ok(r.status === 401, "pageFlags needs a sign-in");
r = await adminFix({ token: "TADM", kind: "signOut", user: "adm" }); ok(r.status === 400, "cannot sign yourself out");
r = await adminFix({ token: "TADM", kind: "signOut", user: "zzz" }); ok(r.status === 400, "unknown person -> 400");
r = await adminFix({ token: "TADM", kind: "signOut", user: "m1" }); ok(r.status === 200, "soft sign-out accepted");
r = await pageFlags({ token: "TMEM" }); ok(r.body.signout_at > 0, "member's app is told to sign out (and clear PC copy)");
r = await pageFlags({ token: "TADM" }); ok(r.body.signout_at === 0, "admin's own app is not told to sign out");
let n = (await pool.query("select count(*)::int n from rm_sessions where user_id='m1'")).rows[0].n; ok(n === 2, "soft sign-out keeps sessions for 10 min so the app can clear its copy");
await pool.query("insert into rm_sessions (token_hash, user_id) values ($1,'m1')", [H("TNEW")]);
r = await adminFix({ token: "TADM", kind: "signOutNow", user: "m1" }); n = (await pool.query("select count(*)::int n from rm_sessions where user_id='m1'")).rows[0].n;
ok(r.status === 200 && n === 0, "sign out now ends all their sessions");
n = (await pool.query("select count(*)::int n from rm_sessions where user_id='adm'")).rows[0].n; ok(n === 2, "admin sessions untouched");
r = await adminFix({ token: "TADM", kind: "unlock", user: "m1" }); n = (await pool.query("select count(*)::int n from rm_login_attempts")).rows[0].n;
ok(r.status === 200 && n === 0 && /can sign in/.test(r.body.msg), "unlock lifts the lock");
r = await adminFix({ token: "TADM", kind: "gapNow" }); ok(r.status === 200, "missing-mail check started");
r = await adminFix({ token: "TADM", kind: "gapNow" }); ok(r.status === 409, "pressed twice -> already running");
await new Promise((s) => setTimeout(s, 80)); ok(crons.join() === "gapCheck", "gapCheck ran once");
r = await adminFix({ token: "TADM", kind: "syncNow" }); await new Promise((s) => setTimeout(s, 80)); ok(r.status === 200 && crons.includes("cron"), "fetch new mail now");
r = await adminFix({ token: "TADM", kind: "restart" }); ok(r.status === 409 && !logs.includes("EXIT"), "restart refused in the first 2 minutes");
up = 500; r = await adminFix({ token: "TADM", kind: "restart" }); await new Promise((s) => setTimeout(s, 1700)); ok(r.status === 200 && logs.includes("EXIT"), "restart after 2 minutes exits (runner starts it again)");
r = await adminFix({ token: "TADM", kind: "backupInfo" }); ok(r.status === 200 && r.body.backup && Array.isArray(r.body.backup.files), "backup status answers");
r = await adminFix({ token: "TADM", kind: "backupNow" }); ok(r.status === 400, "backup refused when backup.mjs is missing");
r = await adminFix({ token: "TADM", kind: "dropTables" }); ok(r.status === 400, "unknown fix refused");
ok(logs.filter((x) => x.startsWith("admin fix:")).length >= 8, "every press is logged");
const pf = (await pool.query("select value from rm_settings where key='page_flags'")).rows[0].value;
ok(pf.reload_by === "Priyanshu" && pf.signout.m1, "page_flags stored");
await pool.end();
console.log(fails ? fails + " FAIL" : "ALL PASS"); process.exitCode = fails ? 1 : 0;
