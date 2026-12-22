/* Bug #28 test: internal mail never leaves Rugs Zone - not by Send later, not by a draft, not by the normal send code.
   Real Edge, built mail-app.html (or MAIL_FILE=...), fake server, nothing is sent. Run: node server/test-internal-mail-28.mjs */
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
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} }, { id: "vinay", name: "Vinay Kumar", login: "vinay@rugscreation.com", email: "vinay@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const at = Date.now() - 3600000;
  S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer 1", email: "buyer1@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO 1", pre: "hi", last: at, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false,
    msgs: [{ gid: "g1", from: "Buyer 1", email: "buyer1@buyer.com", at, subject: "PO 1", to: "teampulse@rugscreation.com", cc: "", body: "Please see PO 1.", atts: [], files: [], light: true }] }];
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  window.__sent = []; window.__other = []; window.__failNext = false;
  window.api = api = function (a, p) { if (a === "schedule" || a === "imSend") { window.__other.push({ a, p: JSON.parse(JSON.stringify(p)) }); return Promise.resolve({ ok: true, id: 1 }); } if (a === "send") { window.__sent.push(JSON.parse(JSON.stringify(p, (k, v) => k === "html" || k === "text" || k === "b64" ? undefined : v)));
      if (window.__failNext) { window.__failNext = false; return Promise.reject(new Error("fake failure")); } return Promise.resolve({ ok: true, messageId: "fake" + window.__sent.length, threadId: "1" }); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
  const orig = FileReader.prototype.readAsDataURL; FileReader.prototype.readAsDataURL = function (f) { setTimeout(() => orig.call(this, f), 50); };
});
const wait = ms => page.waitForTimeout(ms), VK = "vinay@rugscreation.com";
const out = () => page.evaluate(() => ({ gmail: window.__sent.length, sch: window.__other.filter(x => x.a === "schedule"), im: window.__other.filter(x => x.a === "imSend").map(x => x.p) }));
const clear = () => page.evaluate(() => { document.getElementById("layer").innerHTML = ""; document.querySelectorAll("body > .scrim, dialog").forEach(x => x.remove()); window.__sent.length = 0; window.__other.length = 0; S.drafts.length = 0; });
const openIm = async () => { await page.evaluate(() => window.rzInternalMail()); await wait(1400); };
const fill = (to, sub, text) => page.evaluate(([to, sub, text]) => { const L = document.getElementById("layer"); L.querySelector("#ct").value = to; L.querySelector("#cs").value = sub; const e = L.querySelector("#cb"); e.innerHTML = text; e.dispatchEvent(new Event("input", { bubbles: true })); }, [to, sub, text]);
const click = sel => page.evaluate(sel => { const b = document.querySelector(sel); if (b) b.click(); return !!b; }, sel);
const win = () => page.evaluate(() => { const L = document.getElementById("layer"), d = L.querySelector(".dlg"); return d ? { im: d.hasAttribute("data-im"), h: d.querySelector("header h3").textContent, to: L.querySelector("#ct").value, sub: L.querySelector("#cs").value, text: L.querySelector("#cb").innerText.trim(), later: !!L.querySelector("#cLater"), from: getComputedStyle(L.querySelector("#cf").closest(".fld")).display } : null; });
const reopen = async () => { await page.evaluate(() => { view = { type: "box", dept: "tp", folder: "drafts" }; openId = null; render(); document.querySelector(".list .m[data-draft]").click(); }); await wait(1400); };
let o, w;
await clear(); await openIm(); w = await win(); ok("the internal window opens, without Send later", w && w.im && !w.later, JSON.stringify(w));
await fill(VK, "Salary", "Private words");
if (w.later) { await click("#cLater"); await click("[data-at]"); await wait(700); o = await out(); ok("Send later does not schedule it as email", !o.sch.length, JSON.stringify(o.sch.map(x => x.p.payload.to))); } else ok("Send later does not schedule it as email", true);
await clear(); await openIm(); await fill(VK, "Salary", "Private words"); await page.evaluate(() => document.querySelector("#layer [data-send]").onclick()); await wait(700); o = await out(); w = await win();
ok("the normal send code refuses an internal window", o.gmail === 0 && !o.sch.length, "emailed " + o.gmail); ok("... and the text stays", w && w.text === "Private words", JSON.stringify(w));
await clear(); await page.evaluate(() => { window.rzInternalMail(); const L = document.getElementById("layer"); L.querySelector("#ct").value = "vinay@rugscreation.com"; L.querySelector("#cs").value = "Fast"; L.querySelector("#cb").innerHTML = "Fast"; L.querySelector("[data-send]").onclick(); }); await wait(700); o = await out();
ok("also in the first moment after opening", o.gmail === 0, "emailed " + o.gmail);
for (const how of ["by hand", "by autosave"]) { await clear(); await openIm(); await fill(VK, "Leave " + how, "Line one<br>Line two");
  if (how === "by hand") await click("#layer [data-dr]"); else { await wait(8500); await page.evaluate(() => { document.getElementById("layer").innerHTML = ""; }); } await wait(300);
  await reopen(); w = await win(); ok("draft " + how + " reopens as internal mail", w && w.im && w.from === "none" && !w.later && /internal/i.test(w.h), JSON.stringify(w));
  ok("... with its To, subject and text, no signature added", w && w.to === VK && w.sub === "Leave " + how && w.text === "Line one\nLine two", JSON.stringify(w));
  await click("#layer [data-send]"); await wait(700); o = await out(); ok("... Send keeps it inside Rugs Zone", o.gmail === 0 && o.im.length === 1 && o.im[0].to[0] === "vinay" && o.im[0].body === "Line one\nLine two", JSON.stringify(o));
  ok("... and the sent draft is gone", await page.evaluate(() => S.drafts.length === 0), "still in Drafts"); }
await clear(); await openIm(); await fill("Vinay Kumar", "Hi", "Hello"); await click("#layer [data-send]"); await wait(500); o = await out(); ok("a normal internal mail still goes by name", o.im.length === 1 && o.im[0].to[0] === "vinay" && o.gmail === 0, JSON.stringify(o));
const nm = async () => { await clear(); await page.evaluate(() => compose({})); await wait(400); await fill("buyer@buyer.com", "PO", "Normal"); };
await nm(); const later = await click("#cLater"); await click("[data-at]"); await wait(700); o = await out(); ok("Send later still works in a normal mail", later && o.sch.length === 1 && o.sch[0].p.payload.to === "buyer@buyer.com", JSON.stringify(o));
await nm(); await click("#layer [data-dr]"); await wait(200); await reopen(); w = await win(); ok("a normal draft still opens as normal mail", w && !w.im && w.later && w.to === "buyer@buyer.com", JSON.stringify(w));
await click("#layer [data-send]"); await wait(900); o = await out(); ok("... and is emailed", o.gmail === 1 && !o.im.length, JSON.stringify(o));
if (process.env.SHOT) { await clear(); await openIm(); await page.screenshot({ path: process.env.SHOT + "-im.png" }); }
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
