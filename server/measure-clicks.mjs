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

/* ---------- measure-clicks.mjs (30 Dec 2026): how long each click takes until the SCREEN changes, on an imitated old i3 ----------
   Headless browser, CPU slowed 4x, a large made-up mailbox (N threads, IDLE not used), a FAKE office server that answers after SERVER_MS
   (so a click that waits for the server shows it). Nothing leaves the PC. Run: node server/measure-clicks.mjs <app.html> <out.json>
   env: N=5000 (threads), CPU=4 (slow-down), SERVER_MS=300.  What it cannot show: the real network, the real server, a real i3. */
const FILE = path.resolve(process.argv[2] || path.join(ROOT, "mail-app.html")), OUT = process.argv[3] || path.join(ROOT, ".tmp/clicks.json");
const N = +(process.env.N || 5000), CPU = +(process.env.CPU || 4), SMS = +(process.env.SERVER_MS || 300);
const R = { app: path.basename(FILE), at: new Date().toISOString(), threads: N, cpuSlowdown: CPU, fakeServerMs: SMS, actions: {}, notes: [] };
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
await ctx.route(u => !/^(file|data|blob|about):/i.test(u.toString()), r => r.abort());
const page = await ctx.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 200)));
await page.addInitScript(INIT);
if (process.env.LITE) await page.addInitScript(() => { try { localStorage.setItem('rugs-lite', '1'); } catch (e) {} });
await page.addInitScript((SMS) => { window.__SMS = SMS; window.__sent = []; window.__lt2 = []; window.__rd = { ls: 0, idb: 0 }; { const gi = Storage.prototype.getItem; Storage.prototype.getItem = function () { window.__rd.ls++; return gi.apply(this, arguments); }; for (const m of ["get", "getAll", "openCursor", "getAllKeys", "count"]) { const o = IDBObjectStore.prototype[m]; if (o) IDBObjectStore.prototype[m] = function () { window.__rd.idb++; return o.apply(this, arguments); }; } } try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt2.push({ at: e.startTime, ms: Math.round(e.duration) }))).observe({ entryTypes: ["longtask"] }); } catch (e) {} }, SMS);
await page.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
const cdp = await ctx.newCDPSession(page);
await page.evaluate(([S0, N]) => { (0, eval)("(" + S0 + ")")(); }, [SETUP.toString(), N]);
/* the bigger mailbox, a few folders, drafts, and a server that is slow on purpose */
await page.evaluate((N) => {
  const BOX = "teampulse@rugscreation.com", th = []; { const me = PEOPLE.find(p => p.id === "jatin"); me.perm = Object.assign({}, me.perm, { delete: true }); me.access = Object.assign({}, me.access, { tp: "full" }); }
  const mkmsgs = (k, at) => { const m = []; for (let i = 0; i < 3; i++) m.push({ gid: "g" + k + "_" + i, from: i % 2 ? "Jatin" : "Buyer " + k, email: i % 2 ? BOX : "b" + k + "@buyer.com", at: at + i, subject: "PO " + k, to: BOX, cc: "", body: "Please confirm PO " + k + " zipper count and the shipping date.", atts: [], files: [], __html: "<html><body><p>Please confirm PO " + k + " zipper count and the shipping date.</p><table><tr><td>Item</td><td>Qty</td></tr><tr><td>Rug " + k + "</td><td>" + (k * 3) + "</td></tr></table><img src=\"https://x.example/a" + k + ".png\" width=\"600\" height=\"200\"><p>" + "Thanks and regards. ".repeat(60) + "</p></body></html>", light: true, full: false, saved: false, ours: !!(i % 2), by: i % 2 ? "jatin" : "" }); return m; };
  for (let k = 1; k <= N; k++) { const at = Date.now() - k * 300000, f = k % 10 < 6 ? "inbox" : k % 10 < 8 ? "archive" : k % 10 < 9 ? "junk" : "deleted";
    th.push({ id: "tp:" + k, box: BOX, dept: "tp", from: "Buyer " + k, email: "b" + k + "@buyer.com", to: [BOX], sub: "PO " + (170000 + k) + " zipper and carton marks", pre: "hello", last: at, owner: "jatin", status: "open", folder: f, unread: !(k % 3), hist: [], cats: [], flag: 0, pinned: 0, full: false, msgs: mkmsgs(k, at) }); }
  S.threads = th; S.drafts = []; for (let i = 0; i < 30; i++) S.drafts.push({ to: "buyer" + i + "@buyer.com", sub: "Draft " + i, body: "Dear buyer, draft text " + i, html: "<p>Dear buyer, draft text " + i + "</p>", at: Date.now() - i * 60000, by: "jatin" });
  const base = window.api; window.api = api = function (a, p) { window.__apiLog[a] = (window.__apiLog[a] || 0) + 1;
    const later = v => new Promise(r => setTimeout(() => r(v), window.__SMS));
    if (a === "send" || a === "reply") { const id = "gx" + Date.now() + window.__sent.length; window.__sent.push(id); return later({ ok: true, messageId: id, threadId: "1" }); }
    if (a === "meta") return later({ ok: true });
    return base.apply(this, arguments); };
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
}, N);
await page.waitForTimeout(4000);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU }); await page.waitForTimeout(+(process.env.IDLE_MS || 9000));  /* a real person waits more than 6 s before the first click: the idle warm-up has run */
/* timing helper: run `go` in the page, wait until `until()` is true and two frames were drawn; report ms and the longest task inside */
const timed = async (name, go, until, opt = {}) => page.evaluate(async ([go, until, opt]) => {
  const g = (0, eval)("(" + go + ")"), u = (0, eval)("(" + until + ")"); const l0 = window.__lt2.length, d0 = JSON.stringify([window.__ls, window.__idb, window.__rd]), t0 = performance.now();
  try { await g(); } catch (e) { return { err: String(e).slice(0, 120) }; }
  let tu = null; for (let i = 0; i < 1500; i++) { if (u()) { tu = performance.now() - t0; break; } await new Promise(r => requestAnimationFrame(r)); }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const ms = Math.round(performance.now() - t0);
  const lt = window.__lt2.slice(l0).map(x => x.ms); const d1 = [window.__ls, window.__idb, window.__rd], b = JSON.parse(d0), disk = { lsWrites: d1[0].n - b[0].n, lsWriteKB: Math.round((d1[0].bytes - b[0].bytes) / 1024), idbWrites: d1[1].n - b[1].n, idbWriteKB: Math.round((d1[1].bytes - b[1].bytes) / 1024), lsReads: d1[2].ls - b[2].ls, idbReads: d1[2].idb - b[2].idb };
  return { ms: tu == null ? null : Math.round(tu), disk, frameMs: ms, longestTaskMs: lt.length ? Math.max(...lt) : 0, timedOut: tu == null };
}, [go.toString(), until.toString(), opt]);
const settle = async (ms = 900) => page.waitForTimeout(ms);
const rec = (n, v) => { (R.actions[n] = R.actions[n] || []).push(v); };
const firstRowFolder = () => { const r = document.querySelector(".list .m[data-open]"); const id = r && r.getAttribute("data-open"); const t = id && S.threads.find(x => x.id === id); return t && t.folder; };
if (process.env.INSTR) await page.evaluate(() => { window.__pt = {}; for (const n of ["renderFolders","renderList","renderRead","renderTop","renderRail","listRows","rzSetList","rowHTML","mailFp","applyLayout"]) { try { const o = (0, eval)(n); (0, eval)(n + "=function(){const t=performance.now();try{return arguments.length?o.apply(this,arguments):o.call(this)}finally{const d=performance.now()-t,r=window.__pt[\"" + n + "\"]||(window.__pt[\"" + n + "\"]={n:0,ms:0});r.n++;r.ms+=d}}"); } catch (e) {} } });
if (process.env.PROFILE) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start"); }
for (const round of [1, 2]) {
  for (const f of ["archive", "junk", "deleted", "inbox"]) {
    rec((f === "inbox" ? "open Inbox" : "open " + f), await timed("f", `async()=>{document.querySelector('.fi[data-f="${f}"]').click()}`, `()=>{const r=document.querySelector(".list .m[data-open]");const id=r&&r.getAttribute("data-open");const t=id&&S.threads.find(x=>x.id===id);return !!t&&t.folder==="${f}"}`)); await settle(); }
  rec("open a mail (saved on the PC)", await timed("o", `async()=>{const r=[...document.querySelectorAll(".list .m[data-open]")][${round + 2}];r.click()}`, `()=>{const f=document.querySelector("#read .raw iframe");return !!f&&!!f.srcdoc&&f.srcdoc.indexOf("<td>Rug ")>=0}`)); await settle();
  rec("open Drafts", await timed("d", `async()=>{document.querySelector('.fi[data-f="drafts"]').click()}`, `()=>document.querySelectorAll(".list .m[data-draft]").length>0`)); await settle();
  rec("open a draft", await timed("dd", `async()=>{document.querySelector(".list .m[data-draft]").click()}`, `()=>!!document.querySelector("#layer #cb")`)); await settle();
  await page.evaluate(() => { const L = document.getElementById("layer"); L.innerHTML = ""; }); await page.evaluate(() => { document.querySelector('.fi[data-f="inbox"]').click(); }); await settle(1500);
  /* archive: the row's own hover button */
  const id1 = await page.evaluate(() => { const r = document.querySelectorAll(".list .m[data-open]")[4]; r.click(); return r.getAttribute("data-open"); }); await page.waitForTimeout(1500);
  rec("Archive (key e on the open mail)", await timed("a", `async()=>{document.dispatchEvent(new KeyboardEvent("keydown",{key:"e",bubbles:true}))}`, `()=>!document.querySelector('.list .m[data-open="${id1}"]')`)); await settle();
  /* junk and move: the same call the ribbon uses */
  const id2 = await page.evaluate(() => document.querySelectorAll(".list .m[data-open]")[4].getAttribute("data-open"));
  rec("Junk", await timed("j", `async()=>{SEL.clear();SEL.add("${id2}");bulkMove("junk")}`, `()=>!document.querySelector('.list .m[data-open="${id2}"]')`)); await settle();
  const id3 = await page.evaluate(() => document.querySelectorAll(".list .m[data-open]")[4].getAttribute("data-open"));
  rec("Move to Archive (several: 5 mails)", await timed("m", `async()=>{SEL.clear();[...document.querySelectorAll(".list .m[data-open]")].slice(3,8).forEach(r=>SEL.add(r.getAttribute("data-open")));bulkMove("archive")}`, `()=>![...document.querySelectorAll(".list .m[data-open]")].some(r=>false)&&document.querySelectorAll(".list .m[data-open]").length>0&&!document.querySelector('.list .m[data-open="${id3}"]')`)); await settle();
  /* delete: the Delete key on the open mail */
  const id4 = await page.evaluate(() => { const r = document.querySelectorAll(".list .m[data-open]")[3]; r.click(); return r.getAttribute("data-open"); }); await page.waitForTimeout(900);
  rec("Delete (ribbon / bin)", await timed("x", `async()=>{SEL.clear();SEL.add("${id4}");bulkMove("deleted")}`, `()=>!document.querySelector('.list .m[data-open="${id4}"]')`)); await settle();
  /* send: reply to the first mail, one click on Send; the window must be gone (and the mail wait in the Outbox) */
  await page.evaluate(() => { const t = S.threads.find(x => x.folder === "inbox"); compose({ t }); }); await page.waitForTimeout(1200);
  await page.evaluate(() => { const L = document.getElementById("layer"); L.querySelector("#ct").value = "kelly@turner-bianca.com"; L.querySelector("#cb").insertAdjacentHTML("afterbegin", "<div>Hi Kelly, the PO details are below. Regards</div>"); });
  rec("Send (window closes)", await timed("s", `async()=>{const L=document.getElementById("layer");const b=[...L.querySelectorAll("button")].find(b=>b.offsetParent!==null&&/^\\s*Send\\s*$/.test(b.textContent))||L.querySelector("[data-send]");b.click()}`, `()=>!document.querySelector("#layer #cb")`)); await settle(1500);
  await page.evaluate(() => { document.querySelector('.fi[data-f="inbox"]').click(); }); await settle(1200);
}
if (process.env.PROFILE) { const { profile } = await cdp.send("Profiler.stop"); const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n])); const dt = profile.timeDeltas; profile.samples.forEach((id, i) => { const n = byId.get(id), k = (n.callFrame.functionName || "(anon)") + " @" + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + (dt[i] || 0)); }); R.profileTop = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => Math.round(v / 1000) + " ms  " + k); console.log(R.profileTop.join(String.fromCharCode(10))); }
const med = a => { const v = a.filter(x => x && x.ms != null).map(x => x.ms).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
R.summary = Object.fromEntries(Object.entries(R.actions).map(([k, a]) => [k, { disk: a.map(x => x.disk), ms: a.map(x => x.ms == null ? "never (" + (x.err || "timeout") + ")" : x.ms), longestTaskMs: Math.max(...a.map(x => x.longestTaskMs || 0)) }]));
if (process.env.INSTR) { R.parts = await page.evaluate(() => Object.fromEntries(Object.entries(window.__pt).map(([k, v]) => [k, v.n + " calls, " + Math.round(v.ms) + " ms"]))); console.log(JSON.stringify(R.parts, null, 1)); }
R.pageErrors = errs; R.notes.push("CPU slowed " + CPU + "x in the browser, not a real i3. Fake server answers after " + SMS + " ms. Times are from the click until the screen shows the change (two frames drawn).");
await browser.close(); fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(R, null, 1)); console.log(JSON.stringify(R.summary, null, 1));
