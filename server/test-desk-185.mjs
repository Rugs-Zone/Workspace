/* Desktop 1.8.5 test: the live desktop part (desk/live.js) loads through BOOT over http, desktop look applied. Based on Barrier 3 - Opens the built mail-app.html the way the Windows app (1.8.4) shows it and does what staff do.
   Test mail only, the server is faked, nothing is sent anywhere. Prints one JSON line: {checks:[{n,ok,why}]}.
   Playwright + Chrome: set PW_DIR / CHROME if they are not in the default places. */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..");
const PW = process.env.PW_DIR || ["/opt/npm-tools/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const BOOT = fs.readFileSync(path.join(here, "gate", "desk-boot-1.8.5.js"), "utf8");
const out = []; const ok = (n, cond, why) => out.push({ n, ok: !!cond, why: cond ? "" : why });

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = []; page.on("pageerror", e => errs.push(String(e)));
const dialogs = []; page.on("dialog", async d => { dialogs.push(d.message().slice(0, 100)); await d.accept(); });
try {
  await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
  const http = await import("node:http"); const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": f.endsWith(".js") ? "text/javascript" : "text/html" }); fs.createReadStream(f).pipe(s); }).listen(0); await new Promise(r => srv.on("listening", r)); globalThis.__srv = srv;
  await page.goto("http://127.0.0.1:" + srv.address().port + "/mail-app.html", { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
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
  await page.waitForTimeout(1500);
  ok("live desktop part loaded (desk/live.js)", await page.evaluate(() => !!window.RZ_DESK_LIVE), "RZ_DESK_LIVE not set");
  ok("desktop version told to the page", await page.evaluate(() => window.RZ_DESK === "1.8.5"), "RZ_DESK missing");
  ok("mail list still drawn", await page.evaluate(() => document.querySelectorAll(".list .m[data-open]").length >= 10), "list not drawn");
  ok("no page errors", errs.length === 0, errs.slice(0, 2).join(" | "));
} catch (e) { ok("ran", false, String(e.message || e)); }
await browser.close(); globalThis.__srv && globalThis.__srv.close();
console.log(JSON.stringify(out));
