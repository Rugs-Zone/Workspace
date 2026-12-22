/* Bug #30 test: a first name alone must never pick a person silently; the sender chooses from a list.
   Real browser, built mail-app.html (or MAIL_FILE=...), made-up people and mail, the server is faked, nothing is sent. */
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
  const p = (id, name, login) => ({ id, name, login, dept: "tp", role: "Member", active: true, perm: {} });
  PEOPLE.length = 0; PEOPLE.push(p("jatin", "Jatin Munjal", "jatin@rugscreation.com"), p("a", "Aamir Khan", "design3@rugscreation.com"), p("r", "Robin Sharma", "robin@rugscreation.com"),
    p("m1", "Amit Kumar", "amit1@rugscreation.com"), p("m2", "Amit Kumar", "amit2@rugscreation.com"), p("x", "Store Desk", "merchandiser2@rugscreation.com"));
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const at = Date.now() - 3600000;
  S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer", email: "buyer@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO", pre: "hi", last: at, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false,
    msgs: [{ gid: "g1", from: "Buyer", email: "buyer@buyer.com", at, subject: "PO", to: "teampulse@rugscreation.com", cc: "", body: "Hello.", atts: [], files: [], light: true }] }];
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  window.__sent = []; window.__toasts = [];
  const t0 = window.toast; window.toast = toast = m => { window.__toasts.push(String(m)); return t0(m); };
  window.api = api = function (a, q) { if (a === "send") { window.__sent.push({ to: q.to, cc: q.cc || "" }); return Promise.resolve({ ok: true, messageId: "fake" + window.__sent.length, threadId: "1" }); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
});
const wait = (ms = 300) => page.waitForTimeout(ms);
const fix = raw => page.evaluate(r => { const o = fixRcpt(r); return { v: o.v, bad: o.bad.join("|") }; }, raw);
let r;
r = await fix("aamir"); ok("first name alone picks nobody", r.v === "", JSON.stringify(r));
r = await fix("robin"); ok("first name that is also the address name picks nobody", r.v === "", JSON.stringify(r));
r = await fix("Robin Smith"); ok("a buyer with a colleague's first name stays unmatched", r.v === "" && r.bad === "Robin Smith", JSON.stringify(r));
r = await fix("aamir2"); ok("digits are not thrown away", r.v === "", JSON.stringify(r));
r = await fix("Amit Kumar"); ok("two people with one name: nobody picked", r.v === "", JSON.stringify(r));
r = await fix("aamir  khan"); ok("full name fills in", r.v === "design3@rugscreation.com", JSON.stringify(r));
r = await fix("merchandiser2"); ok("address name fills in", r.v === "merchandiser2@rugscreation.com", JSON.stringify(r));
r = await fix("Buyer <b@x.com>, design3@rugscreation.com"); ok("real addresses unchanged", r.v === "b@x.com, design3@rugscreation.com" && !r.bad, JSON.stringify(r));

const open = async (to, cc = "") => { await page.evaluate(() => { document.querySelectorAll(".rzab").forEach(e => e.remove()); document.getElementById("layer").innerHTML = ""; window.__sent = []; window.__toasts = []; compose({ t: S.threads[0], fwd: true }); }); await wait(700);
  await page.evaluate(([to, cc]) => { const L = document.getElementById("layer"); L.querySelector("#ct").value = to; L.querySelector("#cc").value = cc; const ed = L.querySelector("#cb"); ed.innerHTML = "FYI"; ed.dispatchEvent(new Event("input", { bubbles: true })); }, [to, cc]); };
const send = async () => { await page.evaluate(() => document.querySelector("#layer [data-send]")?.click()); await wait(900); };
const st = () => page.evaluate(() => ({ list: [...document.querySelectorAll(".rzpick [data-pk]")].map(b => b.dataset.pk).join(","), to: document.querySelector("#layer #ct")?.value, cc: document.querySelector("#layer #cc")?.value, sent: JSON.stringify(window.__sent), toasts: window.__toasts.join(" / ") }));
const press = async sel => { const found = await page.evaluate(s => { const b = document.querySelector(s); if (b) b.click(); return !!b; }, sel); await wait(); return found; };
let s;

await open("aamir"); await send(); s = await st();
ok("Send with a first name: nothing sent", s.sent === "[]", JSON.stringify(s));
ok("Send with a first name: list shows the person", s.list === "design3@rugscreation.com", JSON.stringify(s));
await press('.rzpick [data-pk="design3@rugscreation.com"]'); s = await st();
ok("picking fills the box and does not send by itself", s.to === "design3@rugscreation.com" && s.sent === "[]" && s.list === "", JSON.stringify(s));
await send(); s = await st();
ok("next Send goes to the picked person", /"to":"design3@rugscreation.com"/.test(s.sent), JSON.stringify(s));

await open("robin"); await send(); await press(".rzpick [data-pkx]"); s = await st();
ok("closing the list changes nothing and sends nothing", s.to === "robin" && s.sent === "[]" && s.list === "", JSON.stringify(s));

await open("robin"); await send(); await page.keyboard.press("Escape"); await wait(); s = await st();
ok("Escape closes only the list", s.to === "robin" && s.list === "" && s.sent === "[]", JSON.stringify(s));

await open("buyer@buyer.com, Amit Kumar", "aamir"); await send(); s = await st();
ok("two people of one name are both offered", s.list === "amit1@rugscreation.com,amit2@rugscreation.com", JSON.stringify(s));
await press('.rzpick [data-pk="amit2@rugscreation.com"]'); s = await st();
ok("the Cc first name is asked next", s.list === "design3@rugscreation.com" && s.to === "buyer@buyer.com, amit2@rugscreation.com", JSON.stringify(s));
await press('.rzpick [data-pk="design3@rugscreation.com"]'); await send(); s = await st();
ok("both picks are what gets sent", /"to":"buyer@buyer.com, amit2@rugscreation.com","cc":"design3@rugscreation.com"/.test(s.sent), JSON.stringify(s));

await open("aamir, Robin Smith"); await press('#layer [data-cx="check"]'); s = await st();
ok("Check names shows the list", s.list === "design3@rugscreation.com", JSON.stringify(s));
await press(".rzpick [data-pkx]"); s = await st();
ok("Check names keeps the text it cannot read", s.to === "aamir, Robin Smith", JSON.stringify(s));

const g = await page.evaluate(async () => { window.__toasts = []; const old = window.ask; let n = 0; window.ask = ask = (a, b, cb) => cb(n++ ? "aamir, b@x.com" : "Test group");
  const btn = document.createElement("button"); btn.setAttribute("data-cgnew", ""); document.body.appendChild(btn); btn.click(); btn.remove(); window.ask = ask = old; return window.__toasts.join(" / "); });
ok("a new group is not saved with a name left out", !/Group "Test group" saved/.test(g) && /aamir/.test(g), g);

ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
