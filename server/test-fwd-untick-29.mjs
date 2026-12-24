/* Bug #29 test: a file that was unticked must not come back into a Forward.
   Real browser, built mail-app.html (or MAIL_FILE=...), test mail only, the server is faked, nothing is sent. */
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
  const atts = ["A.pdf", "B.pdf", "C.pdf"].map(name => ({ name, size: 7, mime: "application/pdf" }));
  S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer", email: "b@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO", pre: "hi", last: Date.now(), owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false,
    msgs: [{ gid: "g1", from: "Buyer", email: "b@buyer.com", at: Date.now(), subject: "PO", to: "teampulse@rugscreation.com", cc: "", body: "Files.", atts, files: [], light: true }] }];
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  window.__pend = []; window.__calls = []; window.__toasts = [];
  const t0 = window.toast; window.toast = toast = m => { window.__toasts.push(String(m)); return t0(m); };
  window.api = api = function (a, p) { if (a === "attachment") { window.__calls.push(p.name); return new Promise((res, rej) => window.__pend.push({ name: p.name, ok: () => res({ ok: true, b64: btoa("PDFDATA"), mime: "application/pdf", name: p.name }), no: () => rej(new Error("boom")) })); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
});
const wait = () => page.waitForTimeout(250);
const open = async () => { await page.evaluate(async () => { for (const k in ATTB) delete ATTB[k]; if (window.caches) await caches.delete(ATT_CACHE);   /* each round downloads afresh (bug #99 reuses saved files) */ document.getElementById("layer").innerHTML = ""; window.__pend = []; window.__calls = []; window.__toasts = []; compose({ t: S.threads[0], fwd: true }); }); await page.waitForTimeout(600); };
const tick = async i => { await page.evaluate(n => document.querySelector('#layer [data-oatt="' + n + '"]').click(), i); await wait(); };
const finish = async () => { for (let k = 0; k < 12; k++) { const n = await page.evaluate(() => { const p = window.__pend.splice(0); p.forEach(x => x.ok()); return p.length; }); await wait(); if (!n) break; } };
const st = () => page.evaluate(() => ({ files: (document.querySelector("#layer #cat")._olk || []).map(f => f.name).sort().join(","), calls: window.__calls.slice().sort().join(","),
  ost: [...document.querySelectorAll("#layer .ost")].map(e => e.textContent).join("|"), toasts: window.__toasts.join(" / ") }));
let s;

await open(); await finish(); s = await st();
ok("normal forward gets all three files", s.files === "A.pdf,B.pdf,C.pdf", JSON.stringify(s));
await tick(1); s = await st();
ok("untick after attach removes it", s.files === "A.pdf,C.pdf", JSON.stringify(s));
await tick(1); await finish(); s = await st();
ok("tick again brings it back once", s.files === "A.pdf,B.pdf,C.pdf", JSON.stringify(s));

await open(); await tick(0); await finish(); s = await st();
ok("untick DURING download: not attached", s.files === "B.pdf,C.pdf", JSON.stringify(s));
ok("untick during download: no left-over 'getting it'", s.ost === "||", JSON.stringify(s));

await open(); await tick(1); await finish(); s = await st();
ok("untick while WAITING: not attached", s.files === "A.pdf,C.pdf", JSON.stringify(s));
ok("untick while waiting: never downloaded", s.calls === "A.pdf,C.pdf", JSON.stringify(s));

await open(); await tick(0); await tick(0); s = await st();
ok("untick + tick during download: still one download", s.calls === "A.pdf", JSON.stringify(s));
await finish(); s = await st();
ok("untick + tick during download: one copy, others follow", s.files === "A.pdf,B.pdf,C.pdf" && s.calls === "A.pdf,B.pdf,C.pdf", JSON.stringify(s));
ok("no 'already attached' message", !/already attached/.test(s.toasts), s.toasts);

await open(); await tick(1); await tick(1); await finish(); s = await st();
ok("waiting file ticked again: one download, one copy", s.files === "A.pdf,B.pdf,C.pdf" && s.calls === "A.pdf,B.pdf,C.pdf" && !/already attached/.test(s.toasts), JSON.stringify(s));

await open(); await tick(0); await page.evaluate(() => window.__pend.splice(0).forEach(x => x.no())); await wait(); s = await st();
ok("failed download of an unticked file is quiet", !/could not be fetched/.test(s.toasts + s.ost), JSON.stringify(s));
await finish(); s = await st();
ok("the other files still follow", s.files === "B.pdf,C.pdf", JSON.stringify(s));

await open(); await page.evaluate(() => window.__pend.splice(0).forEach(x => x.no())); await wait(); s = await st();
ok("failed download of a ticked file still says so", /A\.pdf could not be fetched/.test(s.toasts), JSON.stringify(s));
await finish(); await tick(0); await finish(); s = await st();
ok("it can be ticked again after a failure", s.files === "A.pdf,B.pdf,C.pdf", JSON.stringify(s));

await open();
await page.evaluate(() => { const inp = document.querySelector("#layer #cat"), dt = new DataTransfer(); dt.items.add(new File(["MINE!!!"], "A.pdf", { type: "application/pdf" })); inp.files = dt.files; inp.dispatchEvent(new Event("change")); });
await finish(); await tick(0); s = await st();
ok("untick does not remove my own file of the same name and size", s.files === "A.pdf,B.pdf,C.pdf", JSON.stringify(s));

ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
