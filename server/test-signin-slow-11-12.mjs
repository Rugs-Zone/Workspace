/* test-signin-slow-11-12.mjs - 23 Dec 2026. Bug 11: a short internet or server failure at start-up must not sign anybody out.
   Bug 12: the 45 s limit on the mail list must cover the whole reply. Real built app, made-up server.
   Run: node server/test-signin-slow-11-12.mjs [other-app.html] */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const FILE = path.resolve(process.argv[2] || path.join(ROOT, "mail-app.html"));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
let pass = 0, fail = 0; const ck = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + JSON.stringify(why))); };
async function open(mode) {
  const ctx = await browser.newContext(); await ctx.route(u => !/^(file|data|blob|about):/i.test(u.toString()), r => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 200)));
  await page.addInitScript(mode => {
    try { localStorage.setItem("rugs-maint-ok", "1"); localStorage.setItem("rugs-token", "t"); } catch (e) {}
    const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 45000 ? 400 : ms, ...a);
    window.__mode = mode; window.__boots = 0;
    window.fetch = async (u, o) => { let b = {}; try { b = JSON.parse(o && o.body || "{}"); } catch (e) {}
      const json = (j, s = 200) => new Response(JSON.stringify(j), { status: s, headers: { "content-type": "application/json" } });
      if (b.action === "boot") { window.__boots++;
        if (window.__mode === "offline") throw new TypeError("Failed to fetch");
        if (window.__mode === "502") return new Response("<html>bad gateway</html>", { status: 502 });
        if (window.__mode === "ended") return json({ error: "Your session ended. Please sign in again." }, 401);
        return new Promise(() => {}); }
      if (b.action === "list" && window.__mode === "halfreply") return { ok: true, status: 200, json: () => new Promise((y, n) => { if (o.signal) o.signal.addEventListener("abort", () => n(new Error("aborted"))); }) };
      return json({ ok: true }); };
  }, mode);
  await page.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
  return { page, ctx, errs };
}
const state = page => page.evaluate(() => ({ token: localStorage.getItem("rugs-token"), retry: !!document.querySelector("[data-bootretry]"), boots: window.__boots, login: !!document.querySelector("input[type=password]") }));
for (const [mode, label] of [["offline", "no internet"], ["502", "server error 502"]]) {
  const { page, ctx, errs } = await open(mode); let s = await state(page);
  ck("11: " + label + " -> the sign-in is kept", s.token === "t" && !s.login, s);
  ck("11: " + label + " -> a Try again button is shown", s.retry, s);
  if (s.retry) { await page.click("[data-bootretry]"); await page.waitForTimeout(400); s = await state(page); }
  ck("11: " + label + " -> it asks the server again", s.boots >= 2, s);
  ck("11: " + label + " -> no page errors", !errs.length, errs); await ctx.close();
}
{ const { page, ctx } = await open("ended"); const s = await state(page);
  ck("11: the server says the sign-in ended -> signed out, as before", !s.token && s.login && !s.retry, s); await ctx.close(); }
{ const { page, ctx } = await open("halfreply");
  const r = await page.evaluate(() => { window.__rzAuthOk = true; return Promise.race([api("list", {}).then(() => "answered", e => e.message), new Promise(y => setTimeout(() => y("still waiting"), 3000))]); });
  ck("12: a reply that stops half way ends with the slow-server message", /slow/i.test(r), r); await ctx.close(); }
/* the server: a database that does not answer must not say "your session ended" */
{ const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(ROOT, "server/local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
  const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
  class E extends Error { constructor(m, st) { super(m); this.status = st || 400; } }
  for (const table of ["rm_sessions", "rm_users"]) {
    const sb = { from: t => { const q = { select: () => q, eq: () => q, maybeSingle: async () => t === table ? { data: null, error: { message: "down" } } : { data: { user_id: "u", expires_at: "2999-01-01", active: true } } }; return q; } };
    const me = new Function("sb", "E", "tokHash", cut("function dbUp(", "\n}\n") + "\n}\n" + cut("async function me(token) {", "async function depts()") + "return me;")(sb, E, async () => "h");
    const st = await me("t").then(() => 200, e => e.status);
    ck("11: database down while reading " + table + " -> 503 (try again), not 401", st === 503, st);
  } }
await browser.close(); console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
