/* Bug #4 test: "Scheduled" may be shown only when the server really saved the scheduled mail.
   Part A runs the real server code cut out of the bundle (or BUNDLE_FILE=...) with a made-up database.
   Part B runs the built app (or MAIL_FILE=...) in a real browser with a faked server. Nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const j = JSON.stringify;

/* ---- A: server ---- */
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(ROOT, "server/local-server/rugs-mail.bundle.mjs"), "utf8");
const a0 = src.indexOf('case "schedule": {'), a1 = src.indexOf('case "scheduledList": {', a0); if (a0 < 0 || a1 < 0) throw new Error("schedule case not found");
class E extends Error { constructor(m, c) { super(m); this.code = c; } }
const server = async result => {
  const sb = { from: () => ({ insert: () => ({ select: () => ({ single: () => Promise.resolve(result) }) }) }) };
  const fn = new Function("sb", "E", "u", "p", "needBox", "threadAccess", "return (async () => { switch ('schedule') { " + src.slice(a0, a1) + " } })();");
  try { return { r: await fn(sb, E, { id: "u1" }, { sendAt: new Date(Date.now() + 36e5).toISOString(), payload: { mailbox: "tp@x.com" } }, async () => {}, async () => {}), err: "" }; }
  catch (e) { return { r: null, err: e.message }; } };
let r;
r = await server({ data: null, error: { message: "disk full" } }); ok("server: save failed, it answers with an error", !r.r && /not scheduled/i.test(r.err), j(r));
r = await server({ data: null, error: null }); ok("server: no saved number, it answers with an error", !r.r && /not scheduled/i.test(r.err), j(r));
r = await server({ data: { id: 7 }, error: null }); ok("server: saved, it gives back the number", r.r?.id === 7, j(r));

/* ---- B: app ---- */
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const errs = []; let page;
const wait = (ms = 700) => page.waitForTimeout(ms);
/* write a forward, Send later "In 1 hour"; the server answers with `answer` */
async function schedule(answer, isNew) {
  if (page) await page.close();
  page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
  await page.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
  await page.goto("file://" + (process.env.MAIL_FILE || path.join(ROOT, "mail-app.html")), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
  await page.evaluate(answer => {
    PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
    DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
    ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
    const at = Date.now() - 3600000;
    S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer", email: "b@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO", pre: "hi", last: at, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: true,
      msgs: [{ gid: "g1", from: "Buyer", email: "b@buyer.com", at, subject: "PO", to: "teampulse@rugscreation.com", cc: "", body: "Hello.", atts: [], files: [] }] }];
    view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    window.__toasts = []; window.__calls = 0; window.__answer = answer;
    const t0 = window.toast; window.toast = toast = m => { window.__toasts.push(String(m)); return t0(m); };
    window.api = api = a => { if (a === "schedule") { window.__calls++; return Promise.resolve(window.__answer); }
      return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
  }, answer);
  await page.evaluate(isNew => compose(isNew ? {} : { t: S.threads[0], fwd: true }), !!isNew); await wait();
  await page.evaluate(() => { const L = document.getElementById("layer"); L.querySelector("#ct").value = "x@buyer.com"; const sub = L.querySelector("#cs"); if (sub && !sub.value) sub.value = "New PO"; const ed = L.querySelector("#cb"); ed.innerHTML = "FYI"; ed.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.evaluate(() => document.querySelector("#layer #cLater").click()); await wait(300);
  await page.evaluate(() => document.querySelector(".scrim [data-at]").click()); await wait(1200);
  await page.evaluate(() => { openId = "tp:1"; render(); }); await wait(400);
}
const st = () => page.evaluate(() => ({ mails: S.threads[0].msgs.length, failed: !!S.threads[0].msgs[1]?.failed, calls: window.__calls, toasts: window.__toasts.join(" / "), box: document.querySelector("#read .notsent")?.textContent || "" }));
let s;
for (const [name, answer] of [["no saved number", { ok: true }], ["empty answer", {}], ["no answer", null]]) {
  await schedule(answer); s = await st();
  ok(name + ": does not say Scheduled", !/Scheduled for/.test(s.toasts) && /Not scheduled/.test(s.toasts), s.toasts);
  ok(name + ": the mail stays on screen as not sent", s.mails === 2 && s.failed && s.box !== "", j(s));
}
await page.evaluate(() => { window.__answer = { id: 9 }; window.__toasts = []; document.querySelector("#read [data-resend]")?.click(); }); await wait(1200); s = await st();
ok("Try again then schedules it", s.calls === 2 && /Scheduled for/.test(s.toasts) && s.mails === 1, j(s));
await schedule({ id: 3 }); s = await st();
ok("saved: says Scheduled and leaves the screen", /Scheduled for/.test(s.toasts) && s.mails === 1, j(s));
const popups = [];
for (const [name, answer, isNew] of [["forward, saved", { id: 3 }], ["forward, not saved", {}], ["new mail, saved", { id: 4 }, true], ["new mail, not saved", {}, true]]) {
  await schedule(answer, isNew); s = await st(); popups.push({ name, asked: s.calls, toasts: s.toasts }); }
ok('no "Sent ✓" pop-up for a scheduled mail (forward and new mail)', popups.every(p => p.asked === 1 && !/Sent ✓|Sent ·/.test(p.toasts)), j(popups));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
