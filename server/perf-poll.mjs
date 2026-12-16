/* perf-poll.mjs - 16 Dec 2026. Measures what ONE 30-second mail check (poll) costs on a slow PC.
   PC health showed "Response.json.then @10445" (= everything that runs after api() answers) freezing
   4-core PCs 0.6-8 s per check (Gulab 39 s / 15 min, Viney 10 s, Ashish 31 s).
   Real built mail-app.html, 1,500 conversations x 4 mails (the cap), CPU slowed 4x, fake server
   answering one changed conversation. Prints ms per poll and the 15 heaviest functions (self time).
   Run: node server/perf-poll.mjs [rounds]   (env THROTTLE=4) */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..");
const PW = process.env.PW_DIR || ["/opt/npm-tools/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const ROUNDS = +process.argv[2] || 5, THR = +(process.env.THROTTLE || 4);
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e)));
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + path.join(ROOT, "mail-app.html"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(([n, o]) => { window.__NM = n; window.__OTHER = o; }, [+process.env.NM || 4, !!process.env.OTHER]);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} }, { id: "shubham", name: "Shubham Aneja", login: "shubham@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} }, { id: "ashish", name: "Ashish Deshwal", login: "ashish@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady = true; try { LIVE = true; } catch (e) {} document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const th = [];
  for (let k = 1; k <= 1500; k++) { const at = Date.now() - k * 1800000, msgs = [], own = k % 3 ? "jatin" : (k % 5 ? null : "ashish"), mb = own === "ashish" ? "ashish" : "jatin";
    for (let i = 0; i < (window.__NM || 4); i++) msgs.push({ gid: "g" + k + "_" + i, from: i % 2 ? "Jatin" : "Buyer " + k, email: i % 2 ? "teampulse@rugscreation.com" : "b" + k + "@buyer" + (k % 40) + ".com", at: at + i * 1000, subject: "PO " + k, to: "teampulse@rugscreation.com", cc: "", body: "Please confirm PO " + k + " zipper count and carton marks. ".repeat(6), atts: [], files: null, sig: "", raw: "", full: false, by: i % 2 ? mb : "", ours: !!(i % 2) });
    const hist = []; for (let h = 0; h < 3; h++) hist.push({ t: "a", txt: "Assigned to Jatin", at: at + h });
    th.push({ id: "tp:" + k, box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer " + k, email: "b" + k + "@buyer" + (k % 40) + ".com", to: ["teampulse@rugscreation.com"], sub: "PO " + (170000 + k) + " zipper and carton marks", pre: "hello", last: at + 3000, owner: own, status: k % 4 ? "open" : "done", folder: k % 17 ? "inbox" : "archive", unread: !(k % 3), hist, _hn: 3, cats: [], flag: 0, pinned: 0, full: false, msgs, parts: [] });
  }
  S.threads = th; th.forEach(t => metaSaved[t.id] = JSON.stringify(metaOf(t)));
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  lastList = new Date().toISOString();
  window.__k = 0;
  try { TOKEN = "t"; } catch (e) {} window.__rzAuthOk = true;
  const fake = function (a, p) {
    if (a === "list") { const k = window.__OTHER ? 15 * (1 + (window.__k++ % 50)) : 1 + (window.__k++ % 50), now = new Date().toISOString();
      return Promise.resolve({ ok: true, now, mailboxes: [{ email: "teampulse@rugscreation.com", dept_id: "tp" }],
        threads: [{ mailbox: "teampulse@rugscreation.com", gmail_thread_id: String(k), subject: "PO " + (170000 + k) + " zipper and carton marks", counterpart_email: "b" + k + "@buyer" + (k % 40) + ".com", counterpart_name: "Buyer " + k, snippet: "new reply " + window.__k, last_msg_at: now, unread: true, owner_id: window.__OTHER ? "ashish" : "jatin", status: "open", folder: "inbox", dept_id: "tp" }],
        messages: [0, 1, 2, 3, 4].map(i => ({ mailbox: "teampulse@rugscreation.com", gmail_thread_id: String(k), gmail_id: i < 4 ? "g" + k + "_" + i : "gn" + window.__k, direction: i % 2 ? "out" : "in", sent_by: i % 2 ? (window.__OTHER ? "ashish" : "jatin") : null, from_email: i % 2 ? "teampulse@rugscreation.com" : "b" + k + "@buyer.com", from_name: "Buyer " + k, sent_at: new Date(Date.now() - (4 - i) * 1000).toISOString(), body_text: "Please confirm PO " + k, to_text: "teampulse@rugscreation.com" })),
        activity: [] }); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], activity: [], n: 0 });
  };
  /* answer at the network, so every api() wrapper of the app (and __pollspeed) runs as on a real PC */
  window.fetch = async function (u, o) { let b = {}; try { b = JSON.parse(o && o.body || "{}"); } catch (e) {} const j = await fake(b.action, b); return new Response(JSON.stringify(j), { status: 200, headers: { "content-type": "application/json" } }); };
});
if (process.env.OPEN) await page.evaluate(() => { openId = "tp:15"; window.__k = 0; });
await page.waitForTimeout(3000);
const cdp = await page.context().newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: THR });
await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
await cdp.send("Profiler.start");
const times = [];
if (process.env.DBG) console.log("dbg", JSON.stringify(await page.evaluate(() => { const t = T_("tp:15"), u = T_("tp:1"); return { own15: t && t.owner, see15: seeMine(t), see1: seeMine(u), n: S.threads.filter(x => seeMine(x)).length, open: typeof openId !== "undefined" ? openId : null }; })));
if (process.env.MICRO) console.log("micro", JSON.stringify(await page.evaluate(() => { const r = {}; for (const n of ["mailFp", "listKey", "inboxUnreadN", "renderFolders", "renderList", "renderTop"]) { try { const f = eval(n); const t0 = performance.now(); for (let i = 0; i < 5; i++) f(); r[n] = +((performance.now() - t0) / 5).toFixed(1); } catch (e) { r[n] = String(e).slice(0, 60); } } return r; })));
const counts = process.env.COUNT ? await page.evaluate(async () => { const c = {}; const wrap = n => { const f = window[n] || eval(n); const w = function () { c[n] = (c[n] || 0) + 1; return f.apply(this, arguments); }; try { eval(n + "=w"); } catch (e) { window[n] = w; } };
  ["mailFp", "isOtp", "listRows", "seeMine", "renderList", "renderFolders", "renderTop", "render"].forEach(n => { try { wrap(n); } catch (e) {} });
  polling = false; syncing = false; await poll(); await new Promise(r => setTimeout(r, 50)); return c; }) : {};
if (process.env.COUNT) console.log("calls per poll", JSON.stringify(counts));
const who = !process.env.COUNT ? {} : await page.evaluate(async () => { const c = {}; const f = mailFp; mailFp = function () { const st = String(new Error().stack).split("\n").slice(2, 5).map(x => x.trim().replace(/^at /, "").replace(/\(file.*?:(\d+):\d+\)/, "L$1")).join(" < "); c[st] = (c[st] || 0) + 1; return f.apply(this, arguments); };
  polling = false; syncing = false; await poll(); await new Promise(r => setTimeout(r, 50)); mailFp = f; return c; });
if (process.env.COUNT) console.log("mailFp callers", JSON.stringify(who, null, 1));
for (let i = 0; i < ROUNDS; i++) {
  const ms = await page.evaluate(async () => { polling = false; syncing = false; const t0 = performance.now(); await poll(); await new Promise(r => setTimeout(r, 0)); return performance.now() - t0; });
  times.push(Math.round(ms));
}
const { profile } = await cdp.send("Profiler.stop");
const self = new Map(), dt = profile.timeDeltas, byId = new Map(profile.nodes.map(n => [n.id, n]));
for (let i = 0; i < profile.samples.length; i++) { const n = byId.get(profile.samples[i]); const f = n.callFrame; const key = (f.functionName || "(anon)") + " L" + (f.lineNumber + 1) + ":" + f.columnNumber; self.set(key, (self.get(key) || 0) + (dt[i] || 0)); }
const incl = new Map(); const parent = new Map(); profile.nodes.forEach(n => (n.children || []).forEach(c => parent.set(c, n.id)));
for (let i = 0; i < profile.samples.length; i++) { const seen = new Set(); let id = profile.samples[i]; while (id) { const f = byId.get(id).callFrame; const key = (f.functionName || "(anon)") + " L" + (f.lineNumber + 1); if (!seen.has(key)) { seen.add(key); incl.set(key, (incl.get(key) || 0) + (dt[i] || 0)); } id = parent.get(id); } }
const inclTop = [...incl.entries()].filter(([k]) => !/^\((root|idle|program|garbage)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => k + " " + Math.round(v / 1000) + "ms");
if (process.env.PARENTS) { const pm = new Map(); for (let i = 0; i < profile.samples.length; i++) { const n = byId.get(profile.samples[i]); if (n.callFrame.functionName !== process.env.PARENTS) continue; let id = parent.get(n.id), ch = []; for (let d = 0; d < 4 && id; d++) { const f = byId.get(id).callFrame; ch.push((f.functionName || "anon") + "L" + (f.lineNumber + 1)); id = parent.get(id); } const k = ch.join(" < "); pm.set(k, (pm.get(k) || 0) + (dt[i] || 0)); } console.log([...pm.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => Math.round(v / 1000) + "ms " + k).join("\n")); }
const top = [...self.entries()].filter(([k]) => !/^\((idle|program|garbage)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => k + " " + Math.round(v / 1000) + "ms");
console.log(JSON.stringify({ skipped: await page.evaluate(() => window.__pollSkipped || 0), throttle: THR, pollMs: times, avg: Math.round(times.reduce((a, b) => a + b, 0) / times.length), median: [...times].sort((a, b) => a - b)[times.length >> 1], busyMs: Math.round(profile.samples.reduce((a, id, i) => { const f = byId.get(id).callFrame.functionName; return /^\((idle|program|garbage collector)\)$/.test(f) ? a : a + (dt[i] || 0); }, 0) / 1000 / ROUNDS), top, inclTop, errors: errs.slice(0, 3) }, null, 1));
await browser.close();
