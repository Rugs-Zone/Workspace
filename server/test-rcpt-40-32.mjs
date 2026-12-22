/* Bug #32 test: recipients after the 40th must not be dropped quietly - block and say the limit.
   Real browser on the built app (or MAIL_FILE=...) with a faked server, plus the real server code. Nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const list = fs.readFileSync(process.env.LIST_FILE || path.join(here, "local-server/rugs-mail-list.bundle.mjs"), "utf8");
const sendSrc = src.slice(src.indexOf("async function send(u, p"), src.indexOf("async function gmailOn("));
class E extends Error { }
const who = n => Array.from({ length: n }, (_, i) => "p" + i + "@buyer.com").join(", ");
const serverSend = async p => { let went = false;
  const fn = new Function("sb", "E", "threadAccess", "needBox", "dbUp", "oneLine", "mime", "gToken", "gmail", "b64u", "SEND", "READ", "saveMessage", "rebuildThread", "log", sendSrc + "return send;")(
    { from: () => ({ update: () => ({ eq: () => ({ eq: () => null }) }) }) }, E, async () => {}, async () => {}, x => x, s => String(s || ""), () => "raw", async () => "t", async () => { went = true; return { id: "g", threadId: "th" }; }, s => s, "s", "r",
    async () => ({ gmail_thread_id: "th" }), async () => {}, async () => {});
  try { await fn({ id: "u1", name: "A" }, { mailbox: "a@x.com", ...p }); return { went, msg: "" }; } catch (e) { return { went, msg: e.message }; } };
let r = await serverSend({ to: who(41) });
ok("server: 41 in To is refused", !r.went && /40/.test(r.msg), JSON.stringify(r));
r = await serverSend({ to: "a@b.com", bcc: who(41) });
ok("server: 41 in Bcc is refused", !r.went && /40/.test(r.msg), JSON.stringify(r));
r = await serverSend({ to: who(40), cc: who(40) });
ok("server: 40 go", r.went, r.msg);
const a = list.indexOf("to = [...new Set(to)]"), b = list.indexOf("const ok = await pool.query(", a);
const im = n => new Function("to", "me", "out", list.slice(a, b) + "return { n: to.length };")(Array.from({ length: n }, (_, i) => "u" + i), "me", x => x);
ok("internal mail: 41 people is refused, not cut", /40/.test(im(41).error || ""), JSON.stringify(im(41)));
ok("internal mail: 40 go", im(40).n === 40, JSON.stringify(im(40)));

const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + (process.env.MAIL_FILE || path.join(ROOT, "mail-app.html")), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
const mail = async (to, cc) => {
  await page.evaluate(() => {
    PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
    DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
    ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
    S.threads = []; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    window.__sent = []; window.__toasts = []; const t0 = window.__t0 || (window.__t0 = window.toast); window.toast = toast = m => { window.__toasts.push(String(m)); return t0(m); };
    window.api = api = (a, p) => { if (a === "send") { window.__sent.push(p); return new Promise(() => {}); } return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
    document.querySelectorAll("dialog.rzsent,.rzab").forEach(d => d.remove()); document.getElementById("layer").innerHTML = ""; compose({});
  });
  await page.waitForTimeout(600);
  await page.evaluate(([t, c]) => { const q = x => document.querySelector("#layer " + x); q("#ct").value = t; q("#cc").value = c; q("#cs").value = "PO"; q("#cb").insertAdjacentHTML("afterbegin", "<div>Hello</div>"); q("footer [data-send]").click(); }, [to, cc]);
  await page.waitForTimeout(900);
  return page.evaluate(() => ({ n: window.__sent.length, to: (window.__sent[0]?.to || "").split(", ").filter(Boolean).length, open: !!document.querySelector("#layer #ct"), toasts: window.__toasts.join(" / ") })); };
let s = await mail(who(41), "");
ok("41 in To: not sent, window stays, limit shown", s.n === 0 && s.open && /40/.test(s.toasts), JSON.stringify(s).slice(0, 200));
s = await mail("a@b.com", who(45));
ok("45 in Cc: not sent, Cc named", s.n === 0 && s.open && /Cc/.test(s.toasts) && /45/.test(s.toasts), JSON.stringify(s).slice(0, 200));
s = await mail(who(40), "");
ok("40 in To: all 40 are sent", s.n === 1 && s.to === 40, JSON.stringify(s).slice(0, 200));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
