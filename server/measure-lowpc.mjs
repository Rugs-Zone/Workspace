import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url), here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch (e) { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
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

/* ---------- measure-lowpc.mjs: what a weak PC feels (30 Dec 2026). Same fake mailbox as measure-speed.mjs. ----------
   Run: node server/measure-lowpc.mjs <app.html> <out.json>      (IDLE_SEC=60 default). Nothing leaves the PC.
   Two cases: THIS PC as it is, and a simulated HP 15 (i3-6006U): the page is told "4 GB, 4 threads" and the CPU is slowed 4x.
   The number in the JSON are measured, never guessed. A headless page cannot show whole-process (Electron) memory: see the notes. */
const FILE = path.resolve(process.argv[2] || path.join(ROOT, "mail-app.html")), OUT = process.argv[3] || path.join(ROOT, ".tmp/lowpc.json"), IDLE = +(process.env.IDLE_SEC || 60);
const CASES = [
  { name: "this PC (24 GB, fast)", mem: 0, cpu: 1, ls: null },
  { name: "this PC, power mode forced off (rugs-lite=0)", mem: 0, cpu: 1, ls: "0" },
  { name: "HP 15 simulated (4 GB / 4 threads, CPU 4x slower)", mem: 4, cpu: 4, ls: null },
  { name: "HP 15 simulated, power mode forced off (rugs-lite=0)", mem: 4, cpu: 4, ls: "0" },
  ...(process.env.DESKTOP_LOW ? [{ name: "HP 15 simulated, Windows app says weak (no browser hints)", mem: 0, cpu: 4, ls: null, desk: 1 }] : [])
];
const R = { app: path.basename(FILE), at: new Date().toISOString(), idleSeconds: IDLE, cases: [], notes: [] };
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
for (const C of CASES) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.route(u => !/^(file|data|blob|about):/i.test(u.toString()), r => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 160)));
  await page.addInitScript((C) => {
    try { localStorage.setItem("rugs-maint-ok", "1"); if (C.ls === null) localStorage.removeItem("rugs-lite"); else localStorage.setItem("rugs-lite", C.ls); } catch (e) {}
    if (C.mem) { Object.defineProperty(navigator, "deviceMemory", { get: () => C.mem }); Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 4 }); }
    window.__si = 0; window.__st = 0; window.__live = new Set(); window.__lt = [];
    const osi = window.setInterval, ocl = window.clearInterval, ost = window.setTimeout;
    window.setInterval = function (f, ms) { const id = osi.apply(this, arguments); window.__si++; window.__live.add(id); return id; };
    window.clearInterval = function (id) { window.__live.delete(id); return ocl.apply(this, arguments); };
    window.setTimeout = function (f, ms) { window.__st++; return ost.apply(this, arguments); };
    try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ entryTypes: ["longtask"] }); } catch (e) {}
    if (C.desk) window.rzDesktop = { version: 3, lowPower: { on: true }, setLowPower() {}, ask() {}, unread() {}, theme() {}, log() {} };
  }, C);
  const cdp = await ctx.newCDPSession(page); await cdp.send("Performance.enable"); if (C.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: C.cpu });
  const met = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m => [m.name, m.value]));
  const t0 = Date.now(); await page.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); const loadMs = Date.now() - t0;
  const m0 = await met();
  const openToInboxMs = await page.evaluate(async (S0) => { const t = performance.now(); (0, eval)("(" + S0 + ")")(); S.threads = window.__th; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    for (let i = 0; i < 600; i++) { if (document.querySelectorAll(".list .m[data-open]").length >= 10) break; await new Promise(r => requestAnimationFrame(r)); } await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t); }, SETUP.toString());
  await page.waitForTimeout(3000);
  /* open 3 mails (with pictures) and count pictures that wait for scrolling */
  const pics = await page.evaluate(async () => { const rows = [...document.querySelectorAll(".list .m[data-open]")]; let img = 0, lazy = 0, ms = []; for (const i of [1, 3, 5]) { const r = rows[i]; if (!r) continue; const t = performance.now(); r.click();
      for (let k = 0; k < 300; k++) { const f = document.querySelector("#read .raw iframe"); if (f && f.srcdoc) break; await new Promise(x => requestAnimationFrame(x)); } ms.push(Math.round(performance.now() - t));
      const f = document.querySelector("#read .raw iframe"); if (f && f.srcdoc) { const d = new DOMParser().parseFromString(f.srcdoc, "text/html"); const im = [...d.querySelectorAll("img")]; img += im.length; lazy += im.filter(x => x.getAttribute("loading") === "lazy").length; } await new Promise(x => setTimeout(x, 400)); }
    return { img, lazy, openMs: ms }; });
  const scroll = await page.evaluate(async () => { const sc = document.querySelector(".list"); if (!sc) return null; const gaps = []; let last = performance.now(); for (let i = 0; i < 60; i++) { sc.scrollTop += 700; await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); gaps.push(Math.round(n - last)); last = n; } return { maxFrameGapMs: Math.max(...gaps), over200: gaps.filter(g => g > 200).length }; });
  const mA = await met(), tA = Date.now(); await page.waitForTimeout(IDLE * 1000); const mB = await met(), secs = (Date.now() - tA) / 1000;
  const st = await page.evaluate(() => ({ lite: !!window.LITE, slow: !!window.SLOW_PC, rows: document.querySelectorAll(".list .m[data-open]").length, domNodes: document.getElementsByTagName("*").length, intervalsLive: window.__live.size, intervalsCreated: window.__si, timeoutsCreated: window.__st, lt: window.__lt, rzJobs: (window.rzBeatInfo ? (function () { try { var o = window.rzBeatInfo(); return Array.isArray(o) ? o.length : (o && o.jobs ? o.jobs.length : null); } catch (e) { return null; } })() : null) }));
  R.cases.push({ name: C.name, litePowerOn: st.lite, loadMs, openToInboxMs, rowsDrawn: st.rows, domNodes: st.domNodes, jsHeapMB: +(mA.JSHeapUsedSize / 1048576).toFixed(1), jsHeapAfterIdleMB: +(mB.JSHeapUsedSize / 1048576).toFixed(1), domNodesMetric: mA.Nodes, pictures: pics, scroll,
    idle: { seconds: Math.round(secs), cpuPercentOfOneCore: +(((mB.TaskDuration - mA.TaskDuration) / secs) * 100).toFixed(2), scriptSeconds: +(mB.ScriptDuration - mA.ScriptDuration).toFixed(2), timeoutsPerMinute: Math.round((st.timeoutsCreated) / ((Date.now() - t0) / 60000)) }, intervalsLive: st.intervalsLive, rzJobs: st.rzJobs, longTasks: { count: st.lt.length, max: Math.max(0, ...st.lt) }, pageErrors: errs });
  await ctx.close();
}
R.notes.push("Fake mailbox: 800 conversations x 3 mails, fake office server (instant). Slow-CPU is a 4x throttle in Chromium, not a real i3-6006U. Whole-process (Electron) memory and the Windows app's saved-mail work are NOT in this table; see docs/LOW-PC-2026-12-30.md.");
await browser.close(); fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(R, null, 1)); console.log(JSON.stringify(R.cases.map(c => ({ n: c.name, lite: c.litePowerOn, load: c.loadMs, inbox: c.openToInboxMs, rows: c.rowsDrawn, dom: c.domNodes, heap: c.jsHeapMB, idleCpu: c.idle.cpuPercentOfOneCore, ints: c.intervalsLive, pics: c.pictures, scroll: c.scroll, err: c.pageErrors.length })), null, 1));
