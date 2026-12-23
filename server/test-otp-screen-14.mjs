/* test-otp-screen-14.mjs - 23 Dec 2026, bug 14: when the sign-in ends, the WhatsApp code screen must close. Real built app, made-up server.
   Run: node server/test-otp-screen-14.mjs [other-app.html] */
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
    window.__mode = mode;
    window.fetch = async (u, o) => { let b = {}; try { b = JSON.parse(o && o.body || "{}"); } catch (e) {}
      const json = (j, s = 200) => new Response(JSON.stringify(j), { status: s, headers: { "content-type": "application/json" } }), ended = () => json({ error: "Your session ended. Please sign in again." }, 401);
      if (b.action === "boot") return json({ otp: true, last4: "1234" }, 423);
      if (b.action === "otpSend") return window.__mode === "endedAtSend" ? ended() : json({ ok: true, last4: "1234" });
      if (b.action === "otpVerify") return window.__mode === "wrong" ? json({ error: "That code is not right" }, 400) : ended();
      if (b.action === "thread") return ended();
      return json({ ok: true }); };
  }, mode);
  await page.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
  return { page, ctx, errs };
}
const state = page => page.evaluate(() => ({ box: !!document.getElementById("otpBox"), token: localStorage.getItem("rugs-token"), login: !!document.querySelector("#login input[type=password]"), flag: !!window.__otpP }));
const out = s => !s.box && !s.token && s.login && !s.flag;
{ const { page, ctx, errs } = await open("endedAtVerify"); let s = await state(page);
  ck("the code screen is shown", s.box, s);
  await page.fill("#otpC", "123456"); await page.waitForTimeout(500); s = await state(page);
  ck("sign-in ended when the code is checked -> the screen closes and the sign-in page shows", out(s), s);
  ck("no page errors", !errs.length, errs); await ctx.close(); }
{ const { page, ctx } = await open("endedAtSend"); const s = await state(page);
  ck("sign-in already ended when the code is sent -> the same", out(s), s); await ctx.close(); }
{ const { page, ctx } = await open("wrong"); await page.fill("#otpC", "123456"); await page.waitForTimeout(500); let s = await state(page);
  ck("a wrong code keeps the code screen", s.box && !!s.token, s);
  await page.evaluate(() => { window.__liveReady = true; window.__rzAuthOk = true; return api("thread", {}).catch(() => {}); }); await page.waitForTimeout(300); s = await state(page);
  ck("sign-in ended by another request while the screen is open -> it closes", out(s), s);
  await page.evaluate(() => { window.__otpAsk({ last4: "1234" }); }); await page.waitForTimeout(200); s = await state(page);
  ck("after signing in again the code screen can open again", s.box, s); await ctx.close(); }
await browser.close(); console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
