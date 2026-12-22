/* Bug #7 test: an edited subject on a reply or forward must be the one that is sent.
   Real browser on the built app (or MAIL_FILE=...) with a faked server, plus the real server send() (or BUNDLE_FILE=...). Nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };

/* ---- server ---- */
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const sendSrc = src.slice(src.indexOf("async function send(u, p"), src.indexOf("async function gmailOn("));
class E extends Error { }
const serverSend = async p => { let subject = "", body = null;
  const old = { data: [{ rfc_message_id: "<a@x>", subject: "PO 12" }] };
  const q = { select: () => q, eq: () => q, order: () => q, update: () => q, then: r => r(old) };
  const fn = new Function("sb", "E", "threadAccess", "needBox", "dbUp", "oneLine", "mime", "gToken", "gmail", "b64u", "SEND", "READ", "saveMessage", "rebuildThread", "log", sendSrc + "return send;")(
    { from: () => q }, E, async () => {}, async () => {}, x => x, s => String(s || ""), o => { subject = o.subject; return "raw"; }, async () => "t", async (t, path, i) => { if (i) body = JSON.parse(i.body); return { id: "g", threadId: "th" }; }, s => s, "s", "r",
    async () => ({ gmail_thread_id: "th" }), async () => {}, async () => {});
  await fn({ id: "u1", name: "A" }, { mailbox: "a@x.com", to: "x@y.com", threadId: "T1", ...p }); return { subject, inThread: !!body.threadId }; };
let r = await serverSend({ subject: "New delivery date", subjectEdited: true });
ok("server: edited reply subject is sent, as a new Gmail conversation", r.subject === "New delivery date" && !r.inThread, JSON.stringify(r));
r = await serverSend({ subject: "Re: PO 12", subjectEdited: true });
ok("server: only the Re: changed: stays in the conversation", r.subject === "Re: PO 12" && r.inThread, JSON.stringify(r));
r = await serverSend({ subject: "Other words", subjectEdited: true, forward: true });
ok("server: edited forward subject is sent", r.subject === "Other words", JSON.stringify(r));
r = await serverSend({ subject: "PO 12" });
ok("server: not edited: Re: and the conversation, as before", r.subject === "Re: PO 12" && r.inThread, JSON.stringify(r));

/* ---- app ---- */
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + (process.env.MAIL_FILE || path.join(ROOT, "mail-app.html")), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
const reply = async (subject, fwd) => {
  await page.evaluate(f => {
    PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
    DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
    ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
    S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer", email: "b@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO 12", pre: "hi", last: Date.now(), owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [],
      msgs: [{ gid: "g1", from: "Buyer", email: "b@buyer.com", at: Date.now(), subject: "PO 12", to: "teampulse@rugscreation.com", cc: "", body: "Hello", atts: [], files: [] }] }];
    view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    window.__sent = []; window.__t = S.threads[0];
    window.api = api = (a, p) => { if (a === "send") { window.__sent.push(p); return Promise.resolve({ messageId: "m9", threadId: p.subjectEdited ? "new9" : "1" }); }
      return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
    document.querySelectorAll("dialog.rzsent").forEach(d => d.remove()); document.getElementById("layer").innerHTML = ""; compose({ t: S.threads[0], fwd: f });
  }, fwd);
  await page.waitForTimeout(600);
  if (fwd) await page.fill("#layer #ct", "c@buyer.com");
  if (subject != null) await page.fill("#layer #cs", subject);
  await page.evaluate(() => { const ed = document.querySelector("#layer #cb"); ed.insertAdjacentHTML("afterbegin", "<div>Please see</div>"); });
  await page.evaluate(() => document.querySelector("#layer footer [data-send]").click()); await page.waitForTimeout(1500);
  return page.evaluate(() => ({ subject: window.__sent[0]?.subject, edited: !!window.__sent[0]?.subjectEdited, mine: window.__t.msgs.filter(m => m.by === "jatin").length })); };
let s = await reply("New delivery date", false);
ok("reply: the typed subject is sent", s.subject === "New delivery date" && s.edited, JSON.stringify(s));
ok("reply: no left-over copy on the old conversation", s.mine === 0, JSON.stringify(s));
s = await reply("Sample photos", true);
ok("forward: the typed subject is sent", s.subject === "Sample photos" && s.edited, JSON.stringify(s));
s = await reply(null, false);
ok("subject not touched: sent as before", s.subject === "PO 12" && !s.edited, JSON.stringify(s));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
