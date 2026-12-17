/* Barrier 3 - REAL USER. Opens the built mail-app.html the way the Windows app (1.8.4) shows it and does what staff do.
   Test mail only, the server is faked, nothing is sent anywhere. Prints one JSON line: {checks:[{n,ok,why}]}.
   Playwright + Chrome: set PW_DIR / CHROME if they are not in the default places. */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..", "..");
const PW = process.env.PW_DIR || ["/opt/npm-tools/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const BOOT = fs.readFileSync(path.join(here, "desk-boot-1.8.7.js"), "utf8");
const out = []; const ok = (n, cond, why) => out.push({ n, ok: !!cond, why: cond ? "" : why });

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = []; page.on("pageerror", e => errs.push(String(e)));
const dialogs = []; page.on("dialog", async d => { dialogs.push(d.message().slice(0, 100)); await d.accept(); });
try {
  await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
  await page.goto("file://" + path.join(ROOT, "mail-app.html"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
  await page.evaluate(() => {
    PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} }, { id: "ashish", name: "Ashish Deshwal", login: "ashish@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} }, { id: "shubham", name: "Shubham", login: "shubham@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} });
    DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
    ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
    const th = []; for (let k = 1; k <= 40; k++) { const at = Date.now() - k * 3600000 * 3, msgs = []; for (let i = 0; i < 2; i++) msgs.push({ gid: "g" + k + "_" + i, from: i % 2 ? "Jatin" : "Buyer " + k, email: i % 2 ? "teampulse@rugscreation.com" : "b" + k + "@buyer.com", at: at + i, subject: "PO " + k, to: "teampulse@rugscreation.com", cc: "", body: "Please confirm PO " + k + " zipper count and the shipping date.", atts: [], files: [], light: true, ours: !!(i % 2), by: i % 2 ? "jatin" : "" });
      th.push({ id: "tp:" + k, box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer " + k, email: "b" + k + "@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO " + (170000 + k) + " zipper and carton marks", pre: "hello", last: at, owner: k % 3 ? "jatin" : null, status: "open", folder: "inbox", unread: !(k % 3), hist: [], cats: [], flag: 0, pinned: 0, full: false, msgs }); }
    S.threads = th; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    window.rzDesktop = { version: 1, ask() {}, unread() {}, theme() {}, log() {} }; window.__rzBoot = null;
    window.__apiLog = []; window.__apiCalls = []; window.__sentIds = []; window.__listFail = false;
    /* fake office server: answers in the real shapes (list -> threads/messages/activity), and Gmail "has" every mail we send */
    const OUT = (id, txt) => ({ gmail_id: id, direction: "out", sent_by: "jatin", mailbox: "teampulse@rugscreation.com", from_email: "teampulse@rugscreation.com", from_name: "Jatin", sent_at: new Date().toISOString(), body_text: txt, body_html: "<p>" + txt + "</p>", to_text: "kelly@turner-bianca.com", light: false });
    window.api = api = function (a, p) { window.__apiLog.push(a); window.__apiCalls.push({ a, p });
      if (a === "send" || a === "reply") { const id = "gx" + Date.now() + window.__sentIds.length; window.__sentIds.push(id); return Promise.resolve({ ok: true, messageId: id, threadId: "1" }); }
      if (a === "list") return window.__listFail ? Promise.reject(new Error("Server error 502")) : Promise.resolve({ ok: true, now: new Date().toISOString(), threads: [], messages: [], activity: [], mailboxes: [] });
      if (a === "thread" && p && Array.isArray(p.ids)) { const ms = p.ids.map(id => window.__sentIds.includes(id) ? OUT(id, "Hi Kelly, please find the PO details attached.") : id === "e1" ? Object.assign(OUT(id, "Words read back from Gmail for the empty mail."), { direction: "in", from_email: "buyer@buyer.com" }) : null).filter(Boolean); if (ms.length) return Promise.resolve({ ok: true, messages: ms }); }
      return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
  });
  await page.evaluate(BOOT); await page.waitForTimeout(1500);
  ok("app draws the mail list", await page.evaluate(() => document.querySelectorAll(".list .m[data-open]").length >= 10), "fewer than 10 rows drawn");

  // 1. a click in the middle of a row opens the mail (not a hover button)
  await page.waitForTimeout(2500); /* bars that appear after start-up (ticker, banners) settle first */
  const r = await page.$(".list .m[data-open]"); let bb = await r.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(300);
  const bb2 = await r.boundingBox(); ok("row stays still under the mouse", Math.abs(bb2.y - bb.y) < 2, "the row jumped " + Math.round(bb2.y - bb.y) + " px when the mouse came over it"); bb = bb2;
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(800);
  ok("row click opens the mail", await page.evaluate(() => typeof openId !== "undefined" && !!openId), "clicking the middle of a row did not open it (a hover button is in the way?)");

  // 2. reply to a buyer with 4 colleagues in Cc and 'please find' in the text: ONE click on Send sends it, no question
  await page.evaluate(() => { const t = S.threads[0]; compose({ t, all: true }); });
  await page.waitForTimeout(600);
  await page.evaluate(() => { const L = document.getElementById("layer"); L.querySelector("#ct").value = "kelly@turner-bianca.com"; const cc = L.querySelector("#cc"); if (cc) cc.value = "shubham@rugscreation.com, vinay@rugscreation.com, ashish@rugscreation.com, dmm1@rugscreation.com"; L.querySelector("#cb").insertAdjacentHTML("afterbegin", "<div>Hi Kelly, please find the PO details attached below. Regards</div>"); });
  ok("compose window opens", await page.evaluate(() => !!document.querySelector("#layer #cb")), "compose did not open");
  await page.evaluate(() => { const L = document.getElementById("layer"); const b = [...L.querySelectorAll("button")].find(b => b.offsetParent !== null && /^\s*Send\s*$/.test(b.textContent)) || L.querySelector("[data-send]"); b && b.click(); });
  await page.waitForTimeout(900);
  const st = await page.evaluate(() => ({ open: !!document.querySelector("#layer #cb"), warn: !!document.querySelector("#layer .olwarn"), sent: window.__apiLog.filter(a => a === "send").length }));
  ok("send = one click, no question", dialogs.length === 0 && !st.warn && st.sent === 1 && !st.open, "questions: " + dialogs.length + " pop-up(s)" + (st.warn ? " + yellow box" : "") + ", sent " + st.sent + "x");

  // 3. regressions that came back after updates before (Sent, sending, "Click to read") - 14 Dec 2026
  await page.waitForTimeout(1500);
  const s1 = await page.evaluate(() => { const t = S.threads[0], m = t.msgs[t.msgs.length - 1];
    return { pop: [...document.querySelectorAll("dialog.rzsent h2")].map(x => x.textContent).join("|"), failed: !!m.failed, err: m.failErr || "", gid: m.gid }; });
  ok("Send: 'Mail has been sent' is confirmed", /Mail has been sent/.test(s1.pop), "the pop-up said: " + (s1.pop || "nothing"));
  ok("Send: a sent mail is not marked Not sent", !s1.failed, "marked Not sent: " + s1.err);
  await page.evaluate(() => document.querySelectorAll("dialog.rzsent").forEach(d => { try { d.close(); } catch (e) {} d.remove(); }));
  const sentRows = () => page.evaluate(() => { view = { type: "box", dept: "tp", folder: "sent" }; render(); const n = document.querySelectorAll('.list .m[data-open="tp:1"]').length; view = { type: "box", dept: "tp", folder: "inbox" }; render(); return n; });
  const sentBefore = await page.evaluate(() => S.threads[0].msgs.filter(m => m.ours || m.by).length);
  const inSent = await sentRows();
  ok("Sent: my sent mail shows in Sent, once", inSent === sentBefore, "Sent shows " + inSent + " row(s) of that conversation for " + sentBefore + " sent mail(s)");
  /* a list reload that fails right after a good send (server busy after an update) must not turn the mail into Not sent */
  await page.evaluate(() => { window.__listFail = true; compose({ t: S.threads[1] }); });
  await page.waitForTimeout(600);
  await page.evaluate(() => { const L = document.getElementById("layer"); L.querySelector("#ct").value = "kelly@turner-bianca.com"; const ed = L.querySelector("#cb"); if (ed) { if ("value" in ed) ed.value = "Second test reply."; else ed.innerHTML = "Second test reply."; }
    const b = [...L.querySelectorAll("button")].find(b => b.offsetParent !== null && /^\s*Send\s*$/.test(b.textContent)) || L.querySelector("[data-send]"); b && b.click(); });
  await page.waitForTimeout(2500);
  const s2 = await page.evaluate(() => { window.__listFail = false; const t = S.threads.find(x => x.id === "tp:2"), m = t && t.msgs[t.msgs.length - 1]; return { sent: window.__apiLog.filter(a => a === "send").length, failed: !!(m && m.failed), err: (m && m.failErr) || "" }; });
  ok("Send: a server hiccup after sending does not say Not sent", s2.sent === 2 && !s2.failed, "sent " + s2.sent + "x, marked Not sent: " + s2.err);
  await page.evaluate(() => document.querySelectorAll("dialog.rzsent").forEach(d => { try { d.close(); } catch (e) {} d.remove(); }));
  /* a mail stored with no words is read from Gmail by itself - no lasting "Click to read this mail" */
  await page.evaluate(() => { const at = Date.now() - 60000; S.threads.unshift({ id: "tp:99", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer 99", email: "buyer@buyer.com", to: ["teampulse@rugscreation.com"], sub: "Empty body test", pre: "", last: at, owner: "jatin", status: "open", folder: "inbox", unread: true, hist: [], cats: [], flag: 0, pinned: 0, full: true,
    msgs: [{ gid: "e1", from: "Buyer 99", email: "buyer@buyer.com", at, subject: "Empty body test", to: "teampulse@rugscreation.com", cc: "", body: "", atts: [], files: [], light: false, full: true, ours: false, by: "" }] }); render(); open("tp:99"); });
  await page.waitForTimeout(6000);
  const s3 = await page.evaluate(() => { const R = document.querySelector("#read") || document.body; let txt = R.innerText; R.querySelectorAll("iframe").forEach(f => { try { txt += " " + (f.contentDocument ? f.contentDocument.body.innerText : "") + " " + (f.srcdoc || ""); } catch (e) { txt += " " + (f.srcdoc || ""); } });
    return { asked: window.__apiCalls.some(c => c.a === "thread" && c.p && Array.isArray(c.p.ids) && c.p.ids.includes("e1")), txt }; });
  ok("Click to read: an empty stored mail is fetched from Gmail by itself", s3.asked, "the app never asked Gmail for the mail with no words");
  ok("Click to read: its words show, not 'Click to read this mail'", /Words read back from Gmail/.test(s3.txt) && !/Click to read this mail/.test(s3.txt), "reading pane shows: " + s3.txt.replace(/\s+/g, " ").slice(-200));
  /* Delete on a one-mail row takes only that mail, not the whole trail (Team Pulse, 14 Dec) */
  const d1 = await page.evaluate(async () => { document.querySelectorAll("dialog").forEach(d => { try { d.close(); } catch (e) {} d.remove(); });
    const L = document.getElementById("layer"); if (L) L.innerHTML = ""; const me = who("jatin"); me.perm = Object.assign({}, me.perm, { delete: true }); me.access = Object.assign({}, me.access, { tp: "full" }); view = { type: "box", dept: "tp", folder: "inbox" }; render();
    const t = S.threads.find(x => x.id === "tp:5"); const n0 = t.msgs.length; open("tp:5"); render();
    const row = document.querySelector('.list .m[data-open="tp:5"][data-mi]'); if (!row) return { err: "no one-mail row for tp:5" };
    row.click(); await new Promise(r => setTimeout(r, 300));
    const can0 = typeof can === "function" ? can("delete") : null;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true })); await new Promise(r => setTimeout(r, 600));
    return { n0, n1: t.msgs.length, folder: t.folder, hid: window.__apiLog.filter(a => a === "hideMsg").length, can0 }; });
  ok("Delete key on one mail keeps the rest of the trail", d1 && !d1.err && d1.can0 === true && d1.folder === "inbox" && d1.n1 === d1.n0 - 1 && d1.hid === 1, JSON.stringify(d1));

  /* search: the Gemini-in-Gmail link points at the mailbox on screen */
  const gl = await page.evaluate(() => { view = { type: "box", dept: "tp", folder: "inbox" }; const q = document.getElementById("q"); if (!q) return "no search box"; q.value = "PO 170003"; renderList(); const a = document.querySelector("a[data-gemlink]"); q.value = ""; renderList(); return a ? a.getAttribute("href") : "no link"; });
  ok("search: 'Ask Gemini in Gmail' opens this mailbox's Gmail search", /authuser=teampulse%40rugscreation\.com#search\/PO%20170003/.test(gl), String(gl));

  /* one shared timer runs the app's loops (patch-beat) */
  const bt = await page.evaluate(() => window.rzBeatInfo ? rzBeatInfo() : null);
  ok("shared timer runs the app's loops", bt && bt.length >= 30 && bt.filter(j => j.runs > 0).length >= 10, bt ? bt.length + " jobs, " + bt.filter(j => j.runs > 0).length + " ran" : "rzEvery missing");

  // 3. no page errors while doing all of that
  ok("no page errors", errs.length === 0, errs.slice(0, 2).join(" | "));
} catch (e) { ok("test ran to the end", false, String(e.message || e).slice(0, 200)); }
await browser.close();
console.log(JSON.stringify({ checks: out }));
