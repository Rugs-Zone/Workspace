/* Bug #34 test: a failed or scheduled reply must not change promise, owner or folder.
   Real browser on the built app (or MAIL_FILE=...) with a faked server, test mail only, nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + (process.env.MAIL_FILE || path.join(ROOT, "mail-app.html")), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
const reply = async (how) => {
  await page.evaluate(h => {
    PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
    DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
    ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
    S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer", email: "b@buyer.com", to: [], sub: "PO 12", pre: "hi", last: Date.now(), owner: null, status: "new", folder: "inbox", unread: false, hist: [],
      msgs: [{ gid: "g1", from: "Buyer", email: "b@buyer.com", at: Date.now(), subject: "PO 12", to: "teampulse@rugscreation.com", cc: "", body: "Hello", atts: [], files: [] }] }];
    view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    window.__how = h; window.__t = S.threads[0]; window.__toasts = []; const t0 = window.__t0 || (window.__t0 = window.toast); window.toast = toast = m => { window.__toasts.push(String(m)); return t0(m); };
    window.api = api = (a) => { if (a === "send") return window.__how === "fail" ? Promise.reject(new Error("Gmail 500")) : Promise.resolve({ messageId: "m9", threadId: "1" });
      if (a === "schedule") return Promise.resolve({ id: 5 });
      return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
    window.loadList = loadList = async () => {};
    document.querySelectorAll("dialog.rzsent,.rzab").forEach(d => d.remove()); document.getElementById("layer").innerHTML = ""; compose({ t: S.threads[0] });
  }, how);
  await page.waitForTimeout(600);
  await page.evaluate(h => { const q = x => document.querySelector("#layer " + x); q("#cb").insertAdjacentHTML("afterbegin", "<div>Will send</div>");
    q("#cp").value = "Send samples"; q("#cpd").value = "2027-01-15"; const sv = q('[data-cy="saveto"]'); if (sv) { sv.value = "archive"; sv.dispatchEvent(new Event("change", { bubbles: true })); }
    if (h === "later") { q("#cLater").click(); document.querySelector(".scrim [data-at]").click(); } else q("footer [data-send]").click(); }, how);
  await page.waitForTimeout(3500);
  return state(); };
const state = () => page.evaluate(() => { const t = window.__t; return { promise: t.promise || "", owner: t.owner || "", status: t.status, folder: t.folder, toasts: window.__toasts.join(" / ") }; });
const same = s => !s.promise && !s.owner && s.status === "new" && s.folder === "inbox";
let s = await reply("fail");
ok("failed reply: nothing changes", same(s), JSON.stringify(s));
await page.evaluate(() => { window.__how = "ok"; const t = window.__t, m = t.msgs[t.msgs.length - 1]; m.failed = false; liveSend(t, m, m.fwd, false); });
await page.waitForTimeout(3500); s = await state();
ok("Try again succeeds: then promise and folder are set", s.promise === "Send samples" && s.folder === "archive", JSON.stringify(s));
s = await reply("later");
ok("scheduled reply: nothing changes", same(s), JSON.stringify(s));
ok("scheduled reply: says so", /not changed/.test(s.toasts), s.toasts);
s = await reply("ok");
ok("normal reply: promise and folder are set as before", s.promise === "Send samples" && s.folder === "archive" && s.status !== "new", JSON.stringify(s));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
