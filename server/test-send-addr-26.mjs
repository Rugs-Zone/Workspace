/* Bug #26 test: the people a Forward goes to (To, Cc, Bcc, Replies-go-to) are taken at the CLICK on Send.
   A: forward to A, big file still being read, a second forward of the SAME conversation to B is sent -> first mail still goes to A.
   B: Bcc and "Replies go to" reach the server as typed.
   C: Try again (after a failed send, with the conversation's addresses changed meanwhile) sends to the SAME people.
   Real Edge, built mail-app.html (or MAIL_FILE=...), fake server, nothing is sent.                                  */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const FILE = process.env.MAIL_FILE || path.join(ROOT, "mail-app.html");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + FILE, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const at = Date.now() - 3600000;
  S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer 1", email: "buyer1@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO 1", pre: "hi", last: at, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false,
    msgs: [{ gid: "g1", from: "Buyer 1", email: "buyer1@buyer.com", at, subject: "PO 1", to: "teampulse@rugscreation.com", cc: "", body: "Please see PO 1.", atts: [], files: [], light: true }] }];
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  window.__sent = []; window.__failNext = false;
  window.api = api = function (a, p) { if (a === "send") { window.__sent.push(JSON.parse(JSON.stringify(p, (k, v) => k === "html" || k === "text" || k === "b64" ? undefined : v)));
      if (window.__failNext) { window.__failNext = false; return Promise.reject(new Error("fake failure")); } return Promise.resolve({ ok: true, messageId: "fake" + window.__sent.length, threadId: "1" }); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
  const orig = FileReader.prototype.readAsDataURL; FileReader.prototype.readAsDataURL = function (f) { setTimeout(() => orig.call(this, f), 3000); };   // a "big" file: reading takes 3 s
});
const fillAndSend = (to, cc, extra) => page.evaluate(({ to, cc, extra }) => { const L = document.getElementById("layer");
  L.querySelector("#ct").value = to; L.querySelector("#cc").value = cc;
  const inp = L.querySelector("#cat"), dt = new DataTransfer(); dt.items.add(new File(["x".repeat(500)], "big-" + to + ".pdf", { type: "application/pdf" })); inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true }));
  const ed = L.querySelector("#cb"); ed.innerHTML = "FYI"; ed.dispatchEvent(new Event("input", { bubbles: true }));
  if (extra) { const bw = L.querySelector("#bccW"); if (bw) { bw.hidden = false; } L.querySelector("#cbcc").value = extra.bcc; L.querySelector("#cRt").value = extra.rt; }
  window.__clickAt = Date.now(); (L.querySelector("[data-send]") || [...L.querySelectorAll("button")].find(b => /^\s*Send\s*$/.test(b.textContent))).click(); }, { to, cc, extra });
// A + B: forward 1 to A (with Bcc and Replies-go-to), then forward 2 of the same conversation to B while 1's file is still being read
await page.evaluate(() => compose({ t: S.threads[0], fwd: true })); await page.waitForTimeout(700);
await fillAndSend("a-person@buyer-a.com", "cc-a@buyer-a.com", { bcc: "secret@rugscreation.com", rt: "replies@rugscreation.com" });
await page.waitForTimeout(800);
ok("A: forward 1 is still being prepared (not sent yet)", await page.evaluate(() => window.__sent.length === 0), "already sent");
await page.evaluate(() => compose({ t: S.threads[0], fwd: true })); await page.waitForTimeout(700);
await fillAndSend("b-person@buyer-b.com", "cc-b@buyer-b.com");
await page.waitForTimeout(5000);
const sent = await page.evaluate(() => window.__sent);
ok("A: both mails were sent", sent.length === 2, "sent " + sent.length);
const first = sent[0] || {}, second = sent[1] || {};
ok("A: the FIRST forward went to A (not B)", /a-person@buyer-a\.com/.test(first.to || "") && !/b-person/.test(first.to || ""), "first mail to: " + first.to + " cc: " + first.cc);
ok("A: the first forward's Cc is A's Cc", /cc-a@buyer-a\.com/.test(first.cc || "") && !/cc-b/.test(first.cc || ""), "first mail cc: " + first.cc);
ok("A: the SECOND forward went to B with B's Cc", /b-person@buyer-b\.com/.test(second.to || "") && /cc-b@buyer-b\.com/.test(second.cc || ""), "second mail to/cc: " + second.to + " / " + second.cc);
ok("B: Bcc reached the server as typed", /secret@rugscreation\.com/.test(first.bcc || ""), "bcc: " + first.bcc);
ok("B: Replies-go-to reached the server as typed", first.replyTo === "replies@rugscreation.com", "replyTo: " + first.replyTo);
// C: Try again after a failed send, with the conversation's addresses changed meanwhile
await page.evaluate(() => { document.getElementById("layer").innerHTML = ""; window.__sent.length = 0; window.__failNext = true; compose({ t: S.threads[0], fwd: true }); }); await page.waitForTimeout(700);
await fillAndSend("c-person@buyer-c.com", "cc-c@buyer-c.com", { bcc: "bcc-c@rugscreation.com", rt: "rt-c@rugscreation.com" });
await page.waitForTimeout(4500);
const c1 = await page.evaluate(() => { const t = S.threads[0], m = t.msgs[t.msgs.length - 1]; const failed = !!m.failed; t._fwdTo = "someone-else@x.com"; t.cc = "other-cc@x.com"; liveSend(t, m, m.fwd, false); return failed; });
await page.waitForTimeout(4500);
const sent2 = await page.evaluate(() => window.__sent); const retry = sent2[1] || {};
ok("C: the first attempt failed (as arranged)", c1 === true && sent2.length === 2, "failed=" + c1 + ", calls=" + sent2.length);
ok("C: Try again goes to the same To and Cc", /c-person@buyer-c\.com/.test(retry.to || "") && /cc-c@buyer-c\.com/.test(retry.cc || "") && !/someone-else|other-cc/.test((retry.to || "") + (retry.cc || "")), "retry to/cc: " + retry.to + " / " + retry.cc);
ok("C: Try again keeps Bcc and Replies-go-to", /bcc-c@rugscreation\.com/.test(retry.bcc || "") && retry.replyTo === "rt-c@rugscreation.com", "retry bcc/replyTo: " + retry.bcc + " / " + retry.replyTo);
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
