/* Bug #3 test: a file must never silently drop out of a mail (unreadable, empty, or more than 20).
   Real browser on the built app (or MAIL_FILE=...) with a faked server, plus the real server send() (or BUNDLE_FILE=...). Nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };

/* ---- server ---- */
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const sendSrc = src.slice(src.indexOf("async function send(u, p"), src.indexOf("async function gmailOn("));
class E extends Error { }
const serverSend = async files => { let went = null;
  const fn = new Function("sb", "E", "threadAccess", "needBox", "dbUp", "oneLine", "mime", "gToken", "gmail", "b64u", "SEND", "READ", "saveMessage", "rebuildThread", "log", sendSrc + "return send;")(
    { from: () => ({ update: () => ({ eq: () => ({ eq: () => null }) }) }) }, E, async () => {}, async () => {}, x => x, s => String(s || ""), o => { went = o.files; return "raw"; }, async () => "t", async () => ({ id: "g", threadId: "th" }), s => s, "s", "r",
    async () => ({ gmail_thread_id: "th" }), async () => {}, async () => {});
  try { await fn({ id: "u1", name: "A" }, { mailbox: "a@x.com", to: "x@y.com", files }); return { went: went.length, msg: "" }; } catch (e) { return { went: null, msg: e.message }; } };
const f = i => ({ name: "f" + i + ".pdf", type: "application/pdf", b64: "QUJD" });
let r = await serverSend(Array.from({ length: 21 }, (_, i) => f(i)));
ok("server: 21 files are refused, not cut to 20", r.went === null && /20 files/.test(r.msg), JSON.stringify(r));
r = await serverSend([f(1), { name: "bad.pdf", type: "application/pdf", b64: "" }]);
ok("server: a file with no content is refused, not dropped", r.went === null && /bad\.pdf/.test(r.msg), JSON.stringify(r));
r = await serverSend(Array.from({ length: 20 }, (_, i) => f(i)));
ok("server: 20 good files go", r.went === 20, JSON.stringify(r));

/* ---- app ---- */
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {}
  const R = FileReader.prototype.readAsDataURL; FileReader.prototype.readAsDataURL = function (f) { if (f && /^locked/.test(f.name)) { setTimeout(() => this.onerror && this.onerror(new Error("x")), 20); return; } return R.call(this, f); }; });
await page.goto("file://" + (process.env.MAIL_FILE || path.join(ROOT, "mail-app.html")), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  S.threads = []; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  window.__sent = []; window.__toasts = [];
  const t0 = window.toast; window.toast = toast = m => { window.__toasts.push(String(m)); return t0(m); };
  window.api = api = (a, p) => { if (a === "send" || a === "schedule") { window.__sent.push(p.payload || p); return new Promise(() => {}); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
});
const file = (name, text = "data") => ({ name, mimeType: "application/pdf", buffer: Buffer.from(text) });
const tryMail = async (files, quick) => {
  await page.evaluate(() => { document.getElementById("layer").innerHTML = ""; window.__sent = []; window.__toasts = []; compose({}); });
  await page.waitForTimeout(500);
  await page.fill("#layer #ct", "b@buyer.com"); await page.fill("#layer #cs", "PO");
  await page.setInputFiles("#layer #cat", files); if (!quick) await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector("#layer footer [data-send]").click()); await page.waitForTimeout(900);
  return page.evaluate(() => ({ sent: window.__sent.map(p => p.files.map(f => f.name + ":" + (f.b64 ? "ok" : "EMPTY")).join(",")), toasts: window.__toasts.join(" / "), open: !!document.querySelector("#layer #cat") })); };
let s = await tryMail([file("a.pdf"), file("locked.pdf")]);
ok("unreadable file: nothing sent, window stays, file named", s.sent.length === 0 && s.open && /locked\.pdf/.test(s.toasts), JSON.stringify(s));
s = await tryMail([file("locked.pdf")], true);
ok("unreadable, Send pressed at once: nothing sent", s.sent.length === 0 && /locked\.pdf/.test(s.toasts), JSON.stringify(s));
s = await tryMail([file("a.pdf"), file("empty.pdf", "")]);
ok("empty file: nothing sent, window stays", s.sent.length === 0 && s.open && /empty\.pdf/.test(s.toasts), JSON.stringify(s));
s = await tryMail(Array.from({ length: 21 }, (_, i) => file("f" + i + ".pdf")));
ok("21 files: nothing sent, window stays, limit shown", s.sent.length === 0 && s.open && /20 files/.test(s.toasts), JSON.stringify(s));
s = await tryMail([file("a.pdf"), file("b.pdf")]);
ok("two good files are sent with their content", s.sent[0] === "a.pdf:ok,b.pdf:ok", JSON.stringify(s));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
