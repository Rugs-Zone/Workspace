/* 10 Dec 2026: PC health monitor (__pchealth, __pchpage). Opens mail-app.html with a faked server.
   Checks: the report has the numbers and no mail text, it is sent as pcHealth, Admin -> PC health draws and explains. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PW = process.env.PW_DIR || ["/opt/node22/lib/node_modules/playwright", "/opt/npm-tools/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const out = []; const ok = (n, c, w) => out.push((c ? "PASS " : "FAIL ") + n + (c ? "" : " :: " + w));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errs = []; page.on("pageerror", e => errs.push(String(e)));
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file:///" + path.join(ROOT, process.env.APP || "mail-app.html").replace(/\\/g, "/").replace(/^\//, ""), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: 1, name: "Priyanshu", login: "p@x.com", dept: "tp", role: "Admin", active: true, perm: {} }, { id: 7, name: "Jatin", login: "j@x.com", dept: "tp", role: "Executive", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = 1; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  S.threads = [{ id: "tp:1", box: "teampulse@x.com", dept: "tp", from: "Buyer", email: "b@x.com", to: [], sub: "SECRET SUBJECT", pre: "SECRET BODY", last: Date.now(), owner: 1, status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false, msgs: [{ gid: "g1", from: "Buyer", at: Date.now(), body: "SECRET BODY", atts: [], files: [] }] }];
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  window.__log = [];
  window.api = api = function (a, b) { window.__log.push([a, b]);
    if (a === "pcHealthList") return Promise.resolve({ ok: true, rows: [
      { user_id: "7", pc: "abc", at: new Date().toISOString(), name: "Jatin", data: { build: "2026-12-09-38", cores: 4, ramGB: 2, p95: 1800, worst: 4200, clicks: 30, lt: 12, ltMs: 9000, ltMax: 2100, mem: 120, errN: 1, errs: ["pch: boom"], slowClicks: [{ what: "open (list)", k: "click", ms: 4900, wait: 3000, run: 1200, draw: 700 }], jsTop: [["renderList", 4, 5200]], apiT: [["open", 3, 2100, 6000, 1]], desk: "1.8.4", os: "Windows 10/11" } },
      { user_id: "1", pc: "def", at: new Date().toISOString(), name: "Priyanshu", data: { build: APP_BUILD, cores: 8, ramGB: 8, p95: 200, worst: 300, clicks: 50, desk: "1.8.6", os: "Windows 10/11", errs: "not a list" } }],
      week: [{ user_id: "7", pc: "abc", n: 20, p95: 1500, slow: 14, errs: 3 }] });
    return Promise.resolve({ ok: true }); };
});
const rep = await page.evaluate(() => window.rzHealth());
ok("report has PC and speed numbers", typeof rep.cores === "number" && "p95" in rep && "ltMs" in rep && "mem" in rep && rep.build === "2026-12-10-12", JSON.stringify(rep).slice(0, 300));
ok("report has no mail text", !/SECRET/.test(JSON.stringify(rep)), "mail text leaked");
ok("report is small", JSON.stringify(rep).length < 3000, JSON.stringify(rep).length);
await page.evaluate(() => { window.TOKEN = "t"; });
await page.evaluate(() => { app = "admin"; adminTab = "pch"; render(); }); await page.waitForTimeout(400);
const txt = await page.evaluate(() => document.body.innerText);
ok("Admin has a PC health tab", await page.evaluate(() => !!document.querySelector('[data-atab="pch"]')), "no tab");
ok("PC health lists both PCs", /Jatin/.test(txt) && /Priyanshu/.test(txt) && /PCs reporting/.test(txt), txt.slice(0, 300));
ok("says why Jatin's PC is slow", /Only 2 GB RAM/.test(txt) && /Clicks slow/.test(txt) && /Old desktop app 1\.8\.4/.test(txt) && /froze/.test(txt), txt.slice(0, 800));
await page.click('[data-pchrow="7|abc"]'); await page.waitForTimeout(200);
const det = await page.evaluate(() => document.body.innerText);
ok("details show the last errors", /pch: boom/.test(det), "no details");
ok("details say what was slow and why", /open \(list\) 4\.9 s \(PC busy before 3\.0 s/.test(det) && /renderList 4x 5\.2 s/.test(det) && /open 3x avg 2\.1 s, worst 6\.0 s, 1 failed/.test(det), det.slice(det.indexOf("Slow clicks"), det.indexOf("Slow clicks") + 300));
const rep2 = await page.evaluate(() => { document.querySelector("#folders .fi, button")?.click(); return window.rzHealth(); });
ok("report carries slow clicks, heavy code and server times", Array.isArray(rep2.slowClicks) && Array.isArray(rep2.jsTop) && Array.isArray(rep2.apiT), JSON.stringify(rep2).slice(0, 200));
await page.click('[data-pchrow="1|def"]'); await page.waitForTimeout(200);
const rt = await page.evaluate(() => window.rzPcReport());
ok("Copy full report has every PC with slow clicks, code and server times", /## Jatin \[abc\]/.test(rt) && /slow clicks: open \(list\) click 4900ms \(wait 3000/.test(rt) && /heavy code: renderList 4x 5200ms/.test(rt) && /server calls: open 3x avg 2100 worst 6000 failed 1/.test(rt) && /## Priyanshu \[def\]/.test(rt), rt.slice(0, 600));
ok("bad data does not break the page", errs.length === 0, errs.join(" | ").slice(0, 300));
console.log(out.join("\n")); await browser.close(); process.exit(out.some(x => x.startsWith("FAIL")) ? 1 : 0);
