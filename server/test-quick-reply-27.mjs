/* Bug #27 test: a quick reply goes only to the address written above its box, never to the To / Cc left by an earlier reply or forward.
   Real Edge, built mail-app.html (or MAIL_FILE=...), fake server, nothing is sent. Run: node server/test-quick-reply-27.mjs */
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
  const orig = FileReader.prototype.readAsDataURL; FileReader.prototype.readAsDataURL = function (f) { setTimeout(() => orig.call(this, f), 50); };
});
await page.evaluate(() => { window.__reset = email => { document.getElementById("layer").innerHTML = ""; const at = Date.now() - 3600000;
  S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer 1", email, to: ["teampulse@rugscreation.com"], sub: "PO 1", pre: "hi", last: at, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false, cc: "",
    msgs: [{ gid: "g1", from: "Buyer 1", email, at, subject: "PO 1", to: "teampulse@rugscreation.com", cc: "", body: "Please see PO 1.", atts: [], files: [] }] }];
  window.__sent.length = 0; openId = "tp:1"; render(); }; });
const wait = ms => page.waitForTimeout(ms), sent = () => page.evaluate(() => window.__sent);
const full = async (o, to, cc, x) => { await page.evaluate(o => compose({ t: S.threads[0], ...o }), o); await wait(400);
  await page.evaluate(({ to, cc, x }) => { const L = document.getElementById("layer"); if (to) L.querySelector("#ct").value = to; if (cc != null) L.querySelector("#cc").value = cc;
    if (x) { L.querySelector("#bccW").hidden = false; L.querySelector("#cbcc").value = x.bcc; L.querySelector("#cRt").value = x.rt; }
    const ed = L.querySelector("#cb"); ed.innerHTML = "Text"; ed.dispatchEvent(new Event("input", { bubbles: true })); L.querySelector("[data-send]").click(); }, { to, cc, x }); await wait(700); };
const quick = async txt => { const label = await page.evaluate(txt => { document.getElementById("layer").innerHTML = ""; document.querySelectorAll("dialog").forEach(d => d.remove()); openId = "tp:1"; render(); const q = document.querySelector("#qr"); q.value = txt;
    const l = q.closest(".inline").querySelector(".to").textContent; document.querySelector("[data-qsend]").click(); return l; }, txt); await wait(600); return label; };
const only = (m, a) => !!m && m.to === a && !m.cc && !m.bcc && !m.replyTo;
const show = m => m ? "to=" + m.to + " cc=" + m.cc + " bcc=" + m.bcc : "nothing sent";
const B1 = "buyer1@buyer.com"; let s;
await page.evaluate(e => __reset(e), B1); await full({}, "other@buyer-b.com", "cc@buyer-b.com", { bcc: "b@rugscreation.com", rt: "r@rugscreation.com" }); const lab = await quick("Quick one"); s = await sent();
ok("full reply still goes to the typed To, Cc, Bcc, Replies-go-to", s[0] && s[0].to === "other@buyer-b.com" && s[0].cc === "cc@buyer-b.com" && s[0].bcc === "b@rugscreation.com" && s[0].replyTo === "r@rugscreation.com", show(s[0]));
ok("quick reply after a full reply goes only to the buyer", only(s[1], B1), show(s[1])); ok("the line above the box names that address", lab.includes(B1), lab);
await quick("Quick two"); s = await sent(); ok("a second quick reply in a row, too", s.length === 3 && only(s[2], B1), show(s[2]));
await page.evaluate(e => __reset(e), B1); await full({ fwd: true }, "x@buyer-b.com", "ccb@buyer-b.com"); await quick("After forward"); s = await sent();
ok("the forward goes to its own To and Cc", s[0] && s[0].to === "x@buyer-b.com" && s[0].cc === "ccb@buyer-b.com" && s[0].forward === true, show(s[0]));
ok("quick reply after a forward does not copy the other buyer", only(s[1], B1), show(s[1]));
ok("nothing is left behind on the conversation", await page.evaluate(() => { const t = S.threads[0]; return !t.cc && !t._replyTo && !t._fwdTo; }), "left over");
await page.evaluate(e => { __reset(e); S.threads[0].cc = "old@buyer-b.com"; S.threads[0]._replyTo = "old2@buyer-b.com"; }, B1); await quick("Old leftovers"); s = await sent();
ok("leftovers saved by an older build are ignored", only(s[0], B1), show(s[0]));
await page.evaluate(e => { __reset(e); window.__failNext = true; }, B1); await quick("Will fail");
await page.evaluate(() => { const t = S.threads[0]; t.cc = "late@x.com"; t._replyTo = "late2@x.com"; const m = t.msgs[t.msgs.length - 1]; liveSend(t, m, m.fwd, false); }); await wait(600); s = await sent();
ok("Try again goes to the same person", s.length === 2 && only(s[1], B1), show(s[1]));
await page.evaluate(e => { __reset(e); document.querySelector("#qr").value = "Hi"; S.threads[0].email = "someone@buyer-c.com"; document.querySelector("[data-qsend]").click(); }, B1); await wait(600); s = await sent();
ok("it goes to the address on screen even if the conversation changed meanwhile", only(s[0], B1), show(s[0]));
await page.evaluate(() => __reset("teampulse@rugscreation.com")); await page.evaluate(() => { document.querySelector("#qr").value = "Keep me"; document.querySelector("[data-qsend]").click(); }); await wait(500);
const no = await page.evaluate(() => ({ n: window.__sent.length, txt: (document.querySelector("#qr") || {}).value, msgs: S.threads[0].msgs.length, lab: document.querySelector("#qr").closest(".inline").querySelector(".to").textContent }));
ok("no address: nothing is sent and the text stays", no.n === 0 && no.txt === "Keep me" && no.msgs === 1, JSON.stringify(no)); ok("... and the line says so", /no address/i.test(no.lab), no.lab);
if (process.env.SHOT) await page.locator(".inline").screenshot({ path: process.env.SHOT + "-none.png" });
await page.evaluate(e => __reset(e), B1); if (process.env.SHOT) await page.locator(".inline").screenshot({ path: process.env.SHOT + "-ok.png" });
await page.evaluate(() => compose({})); await wait(400); await page.evaluate(() => { const L = document.getElementById("layer"); L.querySelector("#ct").value = "new@buyer-d.com"; L.querySelector("#cc").value = "ccd@buyer-d.com"; L.querySelector("#cs").value = "New one"; L.querySelector("#cb").innerHTML = "Text"; L.querySelector("[data-send]").click(); }); await wait(700); s = await sent();
ok("a brand-new mail still goes to its To and Cc", s.length === 1 && s[0].to === "new@buyer-d.com" && s[0].cc === "ccd@buyer-d.com", show(s[0]));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
