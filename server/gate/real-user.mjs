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
const PW = process.env.PW_DIR || ["/opt/npm-tools/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const BOOT = fs.readFileSync(path.join(here, "desk-boot-1.8.5.js"), "utf8");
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
    window.__apiLog = []; window.api = api = function (a) { window.__apiLog.push(a); if (a === "send" || a === "reply") return Promise.resolve({ ok: true, messageId: "gx" + Date.now(), threadId: "1" }); return Promise.resolve({ ok: true, value: null, threads: [], msgs: [], activity: [], n: 0 }); };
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

  // 3. no page errors while doing all of that
  ok("no page errors", errs.length === 0, errs.slice(0, 2).join(" | "));
} catch (e) { ok("test ran to the end", false, String(e.message || e).slice(0, 200)); }
await browser.close();
console.log(JSON.stringify({ checks: out }));
