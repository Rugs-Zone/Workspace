// patch-login-otp.js - 14 Dec 2026: daily WhatsApp sign-in code (server.mjs). Safe to run twice.
// One code a day per person (day changes at 9 PM IST). After 9 PM the sign-in is LOCKED (423), never signed out,
// so the desktop app keeps its saved mail. Email + WhatsApp code sign-in (otpStart / otpLogin) and an admin switch.
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, "local-server", "server.mjs");
let s = fs.readFileSync(f, "utf8");
if (s.includes("__otp14")) { console.log("already patched"); process.exit(0); }
const A = '    try { pj = JSON.parse(body.toString("utf8") || "{}"); } catch {}\n';
if (s.split(A).length !== 2) throw new Error("anchor A not found once");
const gate = A + `    /* __otp14 14 Dec 2026: daily WhatsApp sign-in code. otp* actions answer here; every other call with a token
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
`;
s = s.replace(A, gate);
const B = "async function sessionUser(token) {\n";
if (s.split(B).length !== 2) throw new Error("anchor B not found once");
const helpers = `/* __otp14 helpers. Any WhatsApp or database problem lets people in (logged), so a Meta outage never stops mail. */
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
  await pool.query(\`insert into public.rm_login_otp (login, code_hash, expires_at, tries, sends) values ($1, $2, now() + interval '5 minutes', 0, $3::jsonb)
    on conflict (login) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0, sends = excluded.sends\`, [login, otpHash(login, code), JSON.stringify(sends)]);
  return { status: 200, body: { ok: true, last4: String(w.last4 || "") } };
}
async function otpCheck(login, code) {
  await otpTables();
  const r = (await pool.query("select code_hash, expires_at, tries from public.rm_login_otp where login = $1", [login])).rows[0];
  if (!r || !r.code_hash) return otpErr(400, "Ask for a code first.");
  if (new Date(r.expires_at).getTime() < Date.now()) return otpErr(400, "This code has expired. Ask for a new one.");
  if (r.tries >= 5) return otpErr(400, "Too many wrong codes. Ask for a new one.");
  if (otpHash(login, String(code || "").replace(/\\D/g, "")) !== r.code_hash) {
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
        await pool.query(\`insert into public.rm_login_otp (login, code_hash, expires_at, tries) values ($1, $2, now() + interval '15 minutes', 0)
          on conflict (login) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0\`, [login, otpHash(login, code)]);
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
` + B;
s = s.replace(B, helpers);
fs.writeFileSync(f, s);
console.log("patched server.mjs");
