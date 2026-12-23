/* app-harness.mjs - used by tests: the real built app with made-up people and server. Nothing leaves the PC. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
let pass = 0, fail = 0;
export const ck = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n + (c || why === undefined ? "" : "  <- " + JSON.stringify(why))); };
export const done = () => { console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0); };
export async function boot(file) {
  const browser = await require(PW).chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } });
  await ctx.route(u => !/^(file|data|blob|about):/i.test(u.toString()), r => r.abort());
  const page = await ctx.newPage(), errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 200)));
  await page.addInitScript(() => {
    try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {}
    window.__calls = []; window.__reply = {};
    window.fetch = async (u, o) => { let b = {}; try { b = JSON.parse(o && o.body || "{}"); } catch (e) {} window.__calls.push(b);
      const f = window.__reply[b.action], j = f ? await f(b) : { ok: true, value: null, threads: [], messages: [], activity: [], rows: [], n: 0 };
      return new Response(JSON.stringify(j), { status: 200, headers: { "content-type": "application/json" } }); };
  });
  await page.goto("file:///" + path.resolve(file || path.join(ROOT, "mail-app.html")).replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
  await page.evaluate(() => {
    PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} }, { id: "ashish", name: "Ashish", login: "ashish@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} });
    DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
    ME = "jatin"; TOKEN = "t"; try { LIVE = true; } catch (e) {} window.__rzAuthOk = true; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
    S.threads = []; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail";
    /* one made-up conversation: mk("a", {sub:"..."}, ["mail text", ...]) */
    window.mk = (k, over, texts) => { const at = Date.now() - 3600000; const t = Object.assign({ id: "tp:" + k, dept: "tp", box: "teampulse@rugscreation.com", gid: k, from: "Buyer " + k, email: "b" + k + "@buyer.com", sub: "PO " + k, pre: "p", folder: "inbox", status: "open", unread: false, owner: "jatin", hist: [], last: at,
      msgs: (texts || ["hello"]).map((x, i) => ({ gid: "g" + k + i, from: "Buyer " + k, email: "b" + k + "@buyer.com", at: at + i * 1000, body: x, to: "teampulse@rugscreation.com", atts: [] })) }, over || {}); S.threads.push(t); return t; };
  });
  return { browser, page, errs };
}
