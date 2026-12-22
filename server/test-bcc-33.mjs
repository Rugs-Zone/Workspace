/* Bug #33 test: a mistyped Bcc or Reply-To must be shown, not quietly thrown away.
   Real browser on the built app (or MAIL_FILE=...) with a faked server, plus the real server send() (or BUNDLE_FILE=...). Nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const sendSrc = src.slice(src.indexOf("async function send(u, p"), src.indexOf("async function gmailOn("));
class E extends Error { }
const serverSend = async p => { let went = false;
  const fn = new Function("sb", "E", "threadAccess", "needBox", "dbUp", "oneLine", "mime", "gToken", "gmail", "b64u", "SEND", "READ", "saveMessage", "rebuildThread", "log", sendSrc + "return send;")(
    { from: () => ({ update: () => ({ eq: () => ({ eq: () => null }) }) }) }, E, async () => {}, async () => {}, x => x, s => String(s || ""), () => "raw", async () => "t", async () => { went = true; return { id: "g", threadId: "th" }; }, s => s, "s", "r",
    async () => ({ gmail_thread_id: "th" }), async () => {}, async () => {});
  try { await fn({ id: "u1", name: "A" }, { mailbox: "a@x.com", to: "x@y.com", ...p }); return { went, msg: "" }; } catch (e) { return { went, msg: e.message }; } };
let r = await serverSend({ replyTo: "sales@" });
ok("server: a wrong Reply-To is refused", !r.went && /Replies go to/.test(r.msg), JSON.stringify(r));
r = await serverSend({ bcc: "good@buyer.com, bad@" });
ok("server: a wrong Bcc is refused", !r.went && /Bcc/.test(r.msg), JSON.stringify(r));
r = await serverSend({ replyTo: "a@b.com", bcc: "good@buyer.com" });
ok("server: good ones go", r.went, r.msg);

const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + (process.env.MAIL_FILE || path.join(ROOT, "mail-app.html")), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
const mail = async (bcc, rt) => {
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
  await page.evaluate(([b, t]) => { const q = x => document.querySelector("#layer " + x); q("#ct").value = "b@buyer.com"; q("#cs").value = "PO"; q("#cb").insertAdjacentHTML("afterbegin", "<div>Hello</div>");
    if (b) { q("#bccTog").click(); q("#cbcc").value = b; } if (t) q("#cRt").value = t; q("footer [data-send]").click(); }, [bcc, rt]);
  await page.waitForTimeout(900);
  return page.evaluate(() => ({ n: window.__sent.length, bcc: window.__sent[0]?.bcc || "", rt: window.__sent[0]?.replyTo || "", open: !!document.querySelector("#layer #cbcc"), toasts: window.__toasts.join(" / ") })); };
let s = await mail("accounts@", "");
ok("half-typed Bcc: not sent, window stays, Bcc named", s.n === 0 && s.open && /Bcc/.test(s.toasts), JSON.stringify(s));
s = await mail("boss@buyer.com, Nobody Known", "");
ok("unknown name in Bcc: not sent", s.n === 0 && /Nobody Known/.test(s.toasts), JSON.stringify(s));
s = await mail("", "sales.buyer.com");
ok("wrong Replies-go-to: not sent", s.n === 0 && s.open && /Replies go to/.test(s.toasts), JSON.stringify(s));
s = await mail("Jatin Munjal, boss@buyer.com", "me@buyer.com");
ok("a colleague's full name in Bcc is turned into the address", s.n === 1 && s.bcc === "jatin@rugscreation.com, boss@buyer.com" && s.rt === "me@buyer.com", JSON.stringify(s));
s = await mail("", "");
ok("no Bcc, no Reply-To: sends as before", s.n === 1 && !s.bcc && !s.rt, JSON.stringify(s));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
