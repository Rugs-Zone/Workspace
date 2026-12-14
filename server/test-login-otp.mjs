/* test-login-otp.mjs - daily WhatsApp sign-in code (__otp14 in server.mjs) against a real Postgres (PGURL, default local tptest).
   WhatsApp itself is faked: the fake records the code the server asked it to send. */
import fs from "node:fs"; import crypto from "node:crypto"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const pg = require(process.env.PG_MOD || "/tmp/pgt/node_modules/pg");
const src = fs.readFileSync(new URL("./local-server/server.mjs", import.meta.url), "utf8");
const a = src.indexOf("/* __otp14 helpers"), b = src.indexOf("async function sessionUser");
const pool = new pg.Pool({ connectionString: process.env.PGURL || "postgres://postgres:pw@127.0.0.1/tptest" });
let fail = 0; const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) fail++; };
const PHONES = { "jatin@rugscreation.com": "919999991234", "adm@rugscreation.com": "919999995678" };
let last = null, down = false, sent = 0;
const fakeFetch = async (url, o) => {
  if (down) throw new Error("network down");
  const j = JSON.parse(o.body); const p = PHONES[j.login];
  if (j.action === "has") return { json: async () => ({ ok: true, has: !!p, last4: p ? p.slice(-4) : "" }) };
  if (j.action === "send") { last = j.code; sent++; return { json: async () => (p ? { ok: true, last4: p.slice(-4) } : { ok: false, error: "no_number" }) }; }
};
const env = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" };
const proc = { env };
const Hs = t => crypto.createHash("sha256").update(t).digest("hex");
async function adminOf(t) { const r = (await pool.query("select u.* from public.rm_sessions s join public.rm_users u on u.id=s.user_id where s.token_hash=$1", [Hs(String(t))])).rows[0]; return r && r.role === "Admin" ? r : null; }
const fails = []; const H = { main: async (req) => { const j = await req.json(); return new Response(JSON.stringify({ me: "boot-for-" + j.token.length }), { status: 200 }); } };
const lib = new Function("pool", "crypto", "log", "process", "fetch", "adminOf", "clientIp", "ipBlocked", "ipFail", "H",
  src.slice(a, b) + "return { otpGate, otpAction, otpDay };")(pool, crypto, () => {}, proc, fakeFetch, adminOf, () => "1.2.3.4", () => false, (ip) => fails.push(ip), H);
const rq = {};
await pool.query(`create schema if not exists public;
  drop table if exists public.rm_login_otp; drop table if exists public.rm_sessions; drop table if exists public.rm_users; drop table if exists public.rm_settings;
  create table public.rm_users (id text primary key, login text, name text, role text, active boolean default true);
  create table public.rm_sessions (token_hash text primary key, user_id text, expires_at timestamptz default now() + interval '14 days', switched_by text);
  create table public.rm_settings (key text primary key, value jsonb);
  insert into public.rm_users values ('u1','jatin@rugscreation.com','Jatin','Member',true),('u2','priya@rugscreation.com','Priya','Member',true),('u3','adm@rugscreation.com','Adm','Admin',true);`);
const sess = async (tok, uid, sw) => pool.query("insert into public.rm_sessions (token_hash,user_id,switched_by) values ($1,$2,$3)", [Hs(tok), uid, sw || null]);
const IST = (y, m, d, h, mi) => Date.UTC(y, m - 1, d, h, mi) - 5.5 * 3600e3;
ok("8:59 PM IST is still that day", lib.otpDay(IST(2026, 12, 14, 20, 59)) === "2026-12-14");
ok("9:00 PM IST starts the next day", lib.otpDay(IST(2026, 12, 14, 21, 0)) === "2026-12-15");
ok("9 AM IST belongs to the day that started at 9 PM", lib.otpDay(IST(2026, 12, 15, 9, 0)) === "2026-12-15");
await sess("T1", "u1");
const g1 = await lib.otpGate("T1"); ok("no code today -> locked with last 4 digits", g1 && g1.last4 === "1234");
let r = await lib.otpAction({ action: "otpSend", token: "T1" }, rq); ok("code sent on WhatsApp", r.status === 200 && /^\d{6}$/.test(last));
r = await lib.otpAction({ action: "otpSend", token: "T1" }, rq); ok("second ask within 45 s refused", r.status === 429);
r = await lib.otpAction({ action: "otpVerify", token: "T1", code: "000000" === last ? "111111" : "000000" }, rq); ok("wrong code -> 400 (never 401)", r.status === 400);
r = await lib.otpAction({ action: "otpVerify", token: "T1", code: last }, rq); ok("right code accepted", r.status === 200);
ok("session unlocked for today", (await lib.otpGate("T1")) === null);
ok("otp_key saved on the session", (await pool.query("select otp_key from public.rm_sessions where token_hash=$1", [Hs("T1")])).rows[0].otp_key === lib.otpDay());
r = await lib.otpAction({ action: "otpVerify", token: "T1", code: last }, rq); ok("a code works only once", r.status === 400);
await sess("T2", "u1"); await pool.query("update public.rm_sessions set otp_key='2026-01-01' where token_hash=$1", [Hs("T2")]);
ok("yesterday's code -> locked again (not signed out)", !!(await lib.otpGate("T2")) && (await pool.query("select 1 from public.rm_sessions where token_hash=$1", [Hs("T2")])).rowCount === 1);
await sess("T3", "u1", "u3"); ok("Switch ID session not asked", (await lib.otpGate("T3")) === null);
await sess("T4", "u2"); ok("person with no WhatsApp number not asked", (await lib.otpGate("T4")) === null);
await sess("T5", "u3"); down = true; ok("WhatsApp service down -> let in", (await lib.otpGate("T5")) === null); down = false;
ok("unknown token left to the mail server", (await lib.otpGate("nope")) === null);
/* email-only sign-in */
r = await lib.otpAction({ action: "otpStart", login: "priya@rugscreation.com" }, rq); ok("email with no number -> clear message", r.status === 400 && /password/.test(r.body.error));
r = await lib.otpAction({ action: "otpStart", login: "nobody@rugscreation.com" }, rq); ok("unknown email -> same message", r.status === 400 && /No WhatsApp number/.test(r.body.error));
await pool.query("update public.rm_login_otp set sends='[]'");
r = await lib.otpAction({ action: "otpStart", login: "ADM" }, rq); ok("short ID 'ADM' -> code sent", r.status === 200 && r.body.last4 === "5678");
const c1 = last;
for (let i = 0; i < 5; i++) await lib.otpAction({ action: "otpLogin", login: "adm", code: c1 === "999999" ? "999998" : "999999" }, rq);
r = await lib.otpAction({ action: "otpLogin", login: "adm", code: c1 }, rq); ok("5 wrong codes -> even the right one refused", r.status === 400 && /Too many/.test(r.body.error));
ok("wrong codes counted against the network address", fails.length >= 5);
await pool.query("update public.rm_login_otp set sends='[]'");
await lib.otpAction({ action: "otpStart", login: "adm@rugscreation.com" }, rq);
await pool.query("update public.rm_login_otp set expires_at = now() - interval '1 minute'");
r = await lib.otpAction({ action: "otpLogin", login: "adm@rugscreation.com", code: last }, rq); ok("expired code refused", r.status === 400 && /expired/.test(r.body.error));
await pool.query("update public.rm_login_otp set sends='[]'");
await lib.otpAction({ action: "otpStart", login: "adm@rugscreation.com" }, rq);
r = await lib.otpAction({ action: "otpLogin", login: "adm@rugscreation.com", code: last }, rq);
ok("email + code -> signed in with token and boot data", r.status === 200 && r.body.token && r.body.token.length > 60 && /^boot-for-/.test(r.body.me));
const T6 = r.body.token;
ok("new sign-in is already trusted for today", (await lib.otpGate(T6)) === null);
/* admin */
r = await lib.otpAction({ action: "otpAdmin", token: "T1", on: false }, rq); ok("non-admin cannot switch it off", r.status === 403);
r = await lib.otpAction({ action: "otpAdmin", token: T6, on: false }, rq); ok("admin switches it off", r.status === 200);
ok("switched off -> nobody asked", (await lib.otpGate("T2")) === null);
r = await lib.otpAction({ action: "otpStart", login: "adm" }, rq); ok("switched off -> email-only sign-in refused", r.status === 400);
await lib.otpAction({ action: "otpAdmin", token: T6, on: true }, rq);
ok("switched on again -> asked again", !!(await lib.otpGate("T2")));
r = await lib.otpAction({ action: "otpAdmin", token: T6, forLogin: "jatin" }, rq); ok("admin one-time code made", r.status === 200 && /^\d{6}$/.test(r.body.code));
const sentBefore = sent;
r = await lib.otpAction({ action: "otpVerify", token: "T2", code: (await lib.otpAction({ action: "otpAdmin", token: T6, forLogin: "jatin" }, rq)).body.code }, rq);
ok("admin's code unlocks the person (no WhatsApp sent)", r.status === 200 && sent === sentBefore && (await lib.otpGate("T2")) === null);
proc.env.LOGIN_OTP_OFF = "1"; await sess("T7", "u1"); ok("LOGIN_OTP_OFF=1 -> nobody asked", (await lib.otpGate("T7")) === null); delete proc.env.LOGIN_OTP_OFF;
await pool.query("drop table public.rm_login_otp; drop table public.rm_sessions; drop table public.rm_users; drop table public.rm_settings;"); await pool.end();
console.log(fail ? fail + " FAILED" : "ALL PASS"); process.exit(fail ? 1 : 0);
