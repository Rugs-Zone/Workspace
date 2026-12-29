/* measure-speed.mjs - 30 Dec 2026. Measures how fast the built mail app feels, the way gate B3 drives it (real headless browser,
   made-up mailbox, FAKE office server, nothing leaves the PC). Not a test: it only prints numbers and writes them to a JSON file.
   Run: node server/measure-speed.mjs <app.html> <out.json>      (IDLE_SEC=300 is the 5-minute watch; set 20 for a quick trial)
   What it can NOT measure (the numbers say "not measured"): sign-in, the real office server, the Windows app's disk copy (offline.js). */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url), here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch (e) { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const FILE = path.resolve(process.argv[2] || path.join(ROOT, "mail-app.html")), OUT = process.argv[3] || path.join(ROOT, ".tmp/speed.json"), IDLE = +(process.env.IDLE_SEC || 300);
const R = { app: path.basename(FILE), at: new Date().toISOString(), idleSeconds: IDLE, notes: [] };
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } });
await ctx.route(u => !/^(file|data|blob|about):/i.test(u.toString()), r => r.abort());

const INIT = () => {
  try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {}
  window.__lt = []; window.__ls = { n: 0, bytes: 0 }; window.__idb = { n: 0, bytes: 0 };
  try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) }))).observe({ entryTypes: ["longtask"] }); } catch (e) {}
  const si = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { try { window.__ls.n++; window.__ls.bytes += String(v).length; } catch (e) {} return si.apply(this, arguments); };
  for (const m of ["put", "add"]) { const o = IDBObjectStore.prototype[m]; IDBObjectStore.prototype[m] = function (v) { try { window.__idb.n++; window.__idb.bytes += JSON.stringify(v).length; } catch (e) { window.__idb.n++; } return o.apply(this, arguments); }; }
};
const SETUP = () => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} }, { id: "ashish", name: "Ashish Deshwal", login: "ashish@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; TOKEN = "t"; try { LIVE = true; } catch (e) {} window.__rzAuthOk = true; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const th = [], BOX = "teampulse@rugscreation.com";
  for (let k = 1; k <= 800; k++) {
    const at = Date.now() - k * 600000, folder = k % 4 === 0 ? "archive" : "inbox", word = k % 2 ? "zipper" : "carton", msgs = [];
    for (let i = 0; i < 3; i++) msgs.push({ gid: "g" + k + "_" + i, from: i % 2 ? "Jatin" : "Buyer " + k, email: i % 2 ? BOX : "b" + k + "@buyer.com", at: at + i, subject: "PO " + k, to: BOX, cc: "", body: "Please confirm PO " + k + " " + word + " count and the shipping date.", atts: [], files: [],
      __html: "<html><body><p>Please confirm PO " + k + " " + word + " count and the shipping date.</p><table><tr><td>Item</td><td>Qty</td></tr><tr><td>Rug " + k + "</td><td>" + (k * 3) + "</td></tr></table><img src=\"https://x.example/a" + k + ".png\" width=\"600\" height=\"200\"><p>" + "Thanks and regards. ".repeat(60) + "</p></body></html>",
      light: true, full: false, saved: false, ours: !!(i % 2), by: i % 2 ? "jatin" : "" });
    th.push({ id: "tp:" + k, box: BOX, dept: "tp", from: "Buyer " + k, email: "b" + k + "@buyer.com", to: [BOX], sub: "PO " + (170000 + k) + " " + word + " and carton marks", pre: "hello", last: at, owner: k % 3 ? "jatin" : null, status: "open", folder, unread: !(k % 3), hist: [], cats: [], flag: 0, pinned: 0, full: false, msgs });
  }
  window.__th = th; window.__apiLog = {}; window.rzDesktop = { version: 1, ask() {}, unread() {}, theme() {}, log() {} };
  window.api = api = function (a, p) { window.__apiLog[a] = (window.__apiLog[a] || 0) + 1;
    if (a === "find") return Promise.resolve({ ok: true, now: new Date().toISOString(), words: String(p.q || "").split(/\s+/), threads: [], messages: [], activity: [], mailboxes: [] });
    if (a === "thread" && p && p.threadId) { const t = window.__th.find(x => x.id === "tp:" + p.threadId); return Promise.resolve({ ok: true, now: new Date().toISOString(), messages: t ? t.msgs.map(m => ({ gmail_id: m.gid, body_html: m.__html, body_text: m.body })) : [] }); }   /* the answer comes at once, as the saved copy on the PC does */
    if (a === "list" || a === "more") return Promise.resolve({ ok: true, now: new Date().toISOString(), threads: [], messages: [], activity: [], mailboxes: [] });
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
};
const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const lt = async (page, from) => page.evaluate(f => window.__lt.filter(x => x.at >= f), from);

/* ---------- A. interactions (a quiet PC is needed; the numbers move if something else is running) ---------- */
{
  const page = await ctx.newPage(); await page.addInitScript(INIT); const errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 160)));
  const t0 = Date.now(); await page.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); R.pageLoadMs = Date.now() - t0;
  await page.waitForTimeout(1200);
  R.openToInboxMs = await page.evaluate(async (S0) => { const t = performance.now(); (0, eval)("(" + S0 + ")")(); S.threads = window.__th; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    for (let i = 0; i < 200; i++) { if (document.querySelectorAll(".list .m[data-open]").length >= 10) break; await new Promise(r => requestAnimationFrame(r)); } await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t); }, SETUP.toString()).catch(e => "error: " + e.message);
  await page.waitForTimeout(3000);
  R.rowsDrawn = await page.evaluate(() => document.querySelectorAll(".list .m[data-open]").length);
  /* folder switch: click Archive, wait until the list shows archive mail, then back to Inbox */
  const folderClick = async (f) => page.evaluate(async (f) => { const b = document.querySelector('.fi[data-f="' + f + '"]'); if (!b) return "no folder button"; const t = performance.now(); b.click();
    for (let i = 0; i < 400; i++) { const r = document.querySelector(".list .m[data-open]"); const id = r && r.getAttribute("data-open"); const th = id && S.threads.find(x => x.id === id); if (th && th.folder === f) break; await new Promise(r => requestAnimationFrame(r)); }
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t); }, f);
  R.folderSwitchMs = [await folderClick("archive"), await folderClick("inbox"), await folderClick("archive"), await folderClick("inbox")];
  await page.waitForTimeout(800);
  /* open a mail that is already saved on the PC: click a row, wait for its body frame */
  const openMs = [];
  for (const idx of [2, 5, 8, 11]) {
    const v = await page.evaluate(async (idx) => { const rows = [...document.querySelectorAll(".list .m[data-open]")]; const r = rows[idx]; if (!r) return "no row"; const k = String(r.getAttribute("data-open")).split(":")[1]; const t = performance.now(); r.click();
      for (let i = 0; i < 400; i++) { const f = document.querySelector("#read .raw iframe"); if (f && f.srcdoc && f.srcdoc.indexOf("<td>Rug " + k + "<") >= 0) break; await new Promise(r => requestAnimationFrame(r)); }
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t); }, idx);
    openMs.push(v); await page.waitForTimeout(500);
  }
  R.openSavedMailMs = openMs;
  /* search: type with real key presses, time from the LAST key until the list shows only matching rows */
  await page.click("#q"); await page.keyboard.press("Control+A"); await page.keyboard.press("Delete"); await page.waitForTimeout(600);
  const tType = await page.evaluate(() => performance.now()); await page.keyboard.type("zipper", { delay: 40 });
  R.searchMs = await page.evaluate(async () => { const t = performance.now(); for (let i = 0; i < 600; i++) { const rows = [...document.querySelectorAll(".list .m[data-open]")]; if (rows.length && rows.every(r => /zipper/i.test(r.textContent))) break; await new Promise(r => requestAnimationFrame(r)); } await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t); });
  R.searchRowsAfter = await page.evaluate(() => document.querySelectorAll(".list .m[data-open]").length);
  await page.click("#q"); await page.keyboard.press("Control+A"); await page.keyboard.press("Delete"); await page.waitForTimeout(1200);
  /* scroll a long list: frame gaps over 200 ms and long tasks */
  const from = await page.evaluate(() => Math.round(performance.now()));
  R.scroll = await page.evaluate(async () => { const sc = document.querySelector(".list") && (document.querySelector(".list").scrollHeight > document.querySelector(".list").clientHeight ? document.querySelector(".list") : document.querySelector(".list").parentElement);
    if (!sc) return "no scroll box"; const gaps = []; let last = performance.now(), rows0 = document.querySelectorAll(".list .m[data-open]").length;
    for (let i = 0; i < 120; i++) { sc.scrollTop += 700; await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); gaps.push(Math.round(n - last)); last = n; }
    return { steps: gaps.length, maxFrameGapMs: Math.max(...gaps), gapsOver200ms: gaps.filter(g => g > 200).length, gapsOver100ms: gaps.filter(g => g > 100).length, rowsBefore: rows0, rowsAfter: document.querySelectorAll(".list .m[data-open]").length }; });
  const all = await lt(page, 0); R.longTasks = { count: all.length, over200ms: all.filter(x => x.ms > 200).length, over1000ms: all.filter(x => x.ms > 1000).length, over4000ms: all.filter(x => x.ms > 4000).length, maxMs: all.reduce((a, x) => Math.max(a, x.ms), 0) };
  R.longTasksDuringScroll = (await lt(page, from)).length; R.pageErrors = errs; await page.close();
}
/* ---------- B. the first 5 minutes after start: what runs by itself ---------- */
{
  const page = await ctx.newPage(); await page.addInitScript(INIT); const cdp = await ctx.newCDPSession(page); await cdp.send("Performance.enable");
  await page.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(800);
  await page.evaluate((S0) => { (0, eval)("(" + S0 + ")")(); S.threads = window.__th; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render(); }, SETUP.toString());
  const get = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m => [m.name, m.value]));
  const m0 = await get(), t0 = Date.now(); await page.waitForTimeout(IDLE * 1000); const m1 = await get(), secs = (Date.now() - t0) / 1000;
  const st = await page.evaluate(() => ({ api: window.__apiLog, ls: window.__ls, idb: window.__idb, lt: window.__lt.length, ltMax: window.__lt.reduce((a, x) => Math.max(a, x.ms), 0), heapMB: Math.round((performance.memory && performance.memory.usedJSHeapSize || 0) / 1048576) }));
  R.idle = { seconds: Math.round(secs), busyCpuPercentOfOneCore: +(((m1.TaskDuration - m0.TaskDuration) / secs) * 100).toFixed(2), scriptSeconds: +(m1.ScriptDuration - m0.ScriptDuration).toFixed(2), apiCalls: st.api, localStorageWrites: st.ls, indexedDbWrites: st.idb, longTasks: st.lt, longestTaskMs: st.ltMax, jsHeapMB: st.heapMB,
    diskNote: "Disk written by the Windows app's own saved copy (offline.js) is NOT measured here - a browser run has no such copy. Only page storage writes are counted." };
  await page.close();
}
R.notes.push("Made-up mailbox of 800 conversations x 3 mails (saved on the PC), fake office server answering at once: real network and server time are NOT included.", "Headless browser on this PC; numbers move when the PC is busy.");
await browser.close(); fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(R, null, 1)); console.log(JSON.stringify(R, null, 1));
