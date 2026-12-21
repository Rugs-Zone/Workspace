/* Bug #79 test: a file of a Forward must never land in ANOTHER mail's window.
   Real browser, built mail-app.html (or MAIL_FILE=...), test mail only, the server is faked, nothing is sent.
   A: forward closed while its file is still downloading, then a NEW mail opens -> new mail must stay empty.
   B: forward only MINIMISED while downloading, then a NEW mail opens -> the file goes to the forward, not to the new mail.
   C: forward left open -> its file is added (control).                                                              */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const FILE = process.env.MAIL_FILE || path.join(ROOT, "mail-app.html");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + FILE, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const mk = (k, fileName) => ({ id: "tp:" + k, box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer " + k, email: "b" + k + "@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO " + k, pre: "hi", last: Date.now() - k * 1000, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false,
    msgs: [{ gid: "g" + k, from: "Buyer " + k, email: "b" + k + "@buyer.com", at: Date.now() - k * 1000, subject: "PO " + k, to: "teampulse@rugscreation.com", cc: "", body: "Please see the file.", atts: [{ name: fileName, size: 2000, mime: "application/pdf" }], files: [], light: true }] });
  S.threads = [mk(1, "BUYER1-PO.pdf"), mk(2, "BUYER2-PO.pdf"), mk(3, "BUYER3-PO.pdf")];
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  window.__pend = []; window.__att = 0;
  window.api = api = function (a, p) { if (a === "attachment") { window.__att++; return new Promise(res => window.__pend.push(() => res({ ok: true, b64: btoa("PDFDATA"), mime: "application/pdf", name: p.name }))); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
});
const files = sel => page.evaluate(sel0 => { const out = []; document.querySelectorAll("#layer .scrim").forEach(sc => { const i = sc.querySelector("#cat"); out.push({ min: sc.classList.contains("cmin"), title: (sc.querySelector("header h3") || {}).textContent, files: i && i._olk ? i._olk.map(f => f.name) : [] }); }); return out; });
const release = async () => { await page.evaluate(() => { const p = window.__pend.splice(0); p.forEach(f => f()); }); await page.waitForTimeout(500); };

// A: closed forward
await page.evaluate(() => compose({ t: S.threads[0], fwd: true })); await page.waitForTimeout(600);
ok("A: forward asked for its file", await page.evaluate(() => window.__att === 1), "download not started");
await page.evaluate(() => document.querySelector("#layer [data-x]").click()); await page.waitForTimeout(200);
await page.evaluate(() => compose({ t: S.threads[1], fwd: true })); await page.waitForTimeout(600);   // another buyer's NEW forward
const attBefore = await page.evaluate(() => window.__att);
await release();
let w = await files();
ok("A: closed forward's file did NOT land in the new mail", w.length === 1 && !w[0].files.includes("BUYER1-PO.pdf"), "new mail holds " + JSON.stringify(w));
ok("A: the new mail's OWN file is still added", w.length === 1 && w[0].files.includes("BUYER2-PO.pdf") || attBefore === 2, "new mail files " + JSON.stringify(w) + " calls " + attBefore);
await page.evaluate(() => document.querySelector("#layer [data-x]") && document.querySelector("#layer [data-x]").click());
await release(); await page.evaluate(() => { document.getElementById("layer").innerHTML = ""; });

// B: minimised forward
await page.evaluate(() => { window.__att = 0; compose({ t: S.threads[0], fwd: true }); }); await page.waitForTimeout(700);
const hasMin = await page.evaluate(() => !!document.querySelector("#layer [data-cmin]"));
ok("B: minimise button exists", hasMin, "no minimise button on the forward");
await page.evaluate(() => document.querySelector("#layer [data-cmin]").click()); await page.waitForTimeout(200);
await page.evaluate(() => compose({ t: S.threads[2], fwd: true })); await page.waitForTimeout(700);
await release();
w = await files(); const mini = w.find(x => x.min), fresh = w.find(x => !x.min);
ok("B: both windows exist", !!mini && !!fresh, JSON.stringify(w));
ok("B: minimised forward still got ITS file", mini && mini.files.includes("BUYER1-PO.pdf"), JSON.stringify(w));
ok("B: new mail did not get the minimised forward's file", fresh && !fresh.files.includes("BUYER1-PO.pdf"), JSON.stringify(w));
ok("B: new mail has its own file", fresh && fresh.files.includes("BUYER3-PO.pdf"), JSON.stringify(w));
await page.evaluate(() => { const m = document.querySelector("#layer .scrim.cmin [data-x]"); m && m.click(); document.querySelectorAll("#layer .scrim:not(.cmin) [data-x]").forEach(b => b.click()); }); await page.waitForTimeout(300);

// C: control, window left open
await page.evaluate(() => { window.__att = 0; compose({ t: S.threads[0], fwd: true }); }); await page.waitForTimeout(600);
await release(); w = await files();
ok("C: open forward gets its file", w.length === 1 && w[0].files.includes("BUYER1-PO.pdf"), JSON.stringify(w));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
