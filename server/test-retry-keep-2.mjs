/* Bug #2 test: "Try again" keeps the whole original request (time, files, Bcc, options).
   Real browser, built mail-app.html (or MAIL_FILE=...), made-up mail, the server is faked, nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const FILE = process.env.MAIL_FILE || path.join(ROOT, "mail-app.html");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const errs = [];
let page;
const wait = (ms = 700) => page.waitForTimeout(ms);
async function fresh() {
  if (page) await page.close();
  page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
  await page.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
  await page.goto("file://" + FILE, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
  await page.evaluate(() => {
    PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
    DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
    ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
    const at = Date.now() - 3600000;
    S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer", email: "b@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO", pre: "hi", last: at, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: true,
      msgs: [{ gid: "g1", from: "Buyer", email: "b@buyer.com", at, subject: "PO", to: "teampulse@rugscreation.com", cc: "", body: "Hello.", atts: [], files: [] }] }];
    view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    window.__calls = []; window.__fail = true; window.__toasts = [];
    const t0 = window.toast; window.toast = toast = m => { window.__toasts.push(String(m)); return t0(m); };
    window.api = api = function (a, p) {
      if (a === "send" || a === "schedule") { const x = a === "send" ? p : p.payload;
        window.__calls.push({ a, sendAt: p.sendAt || "", cid: x.clientId, to: x.to, bcc: x.bcc, imp: x.important, rr: x.receipt, files: (x.files || []).map(f => f.name + ":" + atob(f.b64)).join(",") });
        return window.__fail ? Promise.reject(new Error("fake failure")) : Promise.resolve({ ok: true, id: 1, messageId: "fake", threadId: "1" }); }
      return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
  });
}
/* write a forward and either Send it or Send later ("In 1 hour"); the first try fails */
async function write({ file, later }) {
  await fresh();
  await page.evaluate(() => compose({ t: S.threads[0], fwd: true })); await wait();
  await page.evaluate(file => { const L = document.getElementById("layer");
    L.querySelector("#ct").value = "x@buyer.com"; L.querySelector("#bccW").hidden = false; L.querySelector("#cbcc").value = "boss@rugscreation.com";
    L.querySelector("#cImp").checked = true; L.querySelector("#cRr").checked = true;
    if (file) { const i = L.querySelector("#cat"), dt = new DataTransfer(); dt.items.add(new File(["PDFDATA"], "PO.pdf", { type: "application/pdf" })); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); }
    const ed = L.querySelector("#cb"); ed.innerHTML = "FYI"; ed.dispatchEvent(new Event("input", { bubbles: true })); }, file);
  await wait(300);
  if (later) { await page.evaluate(() => document.querySelector("#layer #cLater").click()); await wait(300); await page.evaluate(() => document.querySelector(".scrim [data-at]").click()); }
  else await page.evaluate(() => document.querySelector("#layer [data-send]").click());
  await wait(1200);
  await page.evaluate(() => { openId = "tp:1"; window.__fail = false; window.__toasts = []; render(); }); await wait(400);
}
const retry = async () => { const had = await page.evaluate(() => { const b = document.querySelector("#read [data-resend]"); if (b) b.click(); return !!b; }); await wait(1200); return had; };
const st = () => page.evaluate(() => ({ calls: window.__calls, toasts: window.__toasts.join(" / "), box: document.querySelector("#read .notsent")?.textContent || "" }));
const same = (a, b) => !!a && !!b && ["a", "sendAt", "cid", "to", "bcc", "imp", "rr", "files"].every(k => a[k] === b[k]);
const j = JSON.stringify;
let s, had;

await write({ file: true, later: true }); had = await retry(); s = await st();
ok("scheduled, failed: Try again is there", had, s.box);
ok("scheduled, failed: retried as scheduled, same time, file and options", s.calls.length === 2 && s.calls[1].a === "schedule" && same(s.calls[0], s.calls[1]) && s.calls[1].files === "PO.pdf:PDFDATA" && s.calls[1].imp === true && s.calls[1].rr === true && /boss@/.test(s.calls[1].bcc), j(s.calls));

await write({ file: true, later: true }); await page.evaluate(() => { const n = Date.now.bind(Date); Date.now = () => n() + 2 * 864e5; }); await retry(); s = await st();
ok("time already passed: nothing is sent", s.calls.length === 1, j(s.calls));
ok("time already passed: it says so", /time has passed/i.test(s.toasts), s.toasts);

/* a reloaded page keeps the words of the failed mail, not the files or the request */
const reload = () => page.evaluate(() => { S.threads = JSON.parse(JSON.stringify(S.threads)); window.__toasts = []; openId = null; render(); document.getElementById("read").innerHTML = ""; openId = "tp:1"; render(); });
await write({ file: true, later: true }); await reload(); await wait(400); had = await retry(); s = await st();
ok("files gone: nothing is sent", s.calls.length === 1, j(s.calls));
ok("files gone: it says attach the files again", /attach the files again/i.test(s.box + s.toasts) && !had, s.box + " | " + s.toasts);

await write({ file: false, later: true }); await reload(); await wait(400); await retry(); s = await st();
ok("scheduled time lost: nothing is sent at once", s.calls.length === 1 && /schedule it/i.test(s.toasts), j(s.calls) + " " + s.toasts);

await write({ file: true, later: false }); had = await retry(); s = await st();
ok("ordinary send with a file, failed: Try again sends it with the file", had && s.calls.length === 2 && s.calls[1].a === "send" && same(s.calls[0], s.calls[1]) && s.calls[1].files === "PO.pdf:PDFDATA", j(s.calls) + " " + s.box);

await write({ file: false, later: false }); await retry(); s = await st();
ok("ordinary send, failed: retry keeps Bcc, High importance and read receipt", s.calls.length === 2 && same(s.calls[0], s.calls[1]) && s.calls[1].imp === true && s.calls[1].rr === true, j(s.calls));

ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
