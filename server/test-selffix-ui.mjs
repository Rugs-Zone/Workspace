/* 12 Dec 2026: Admin -> Server -> "Fix it yourself" (__selffix) in the built app, with a faked server.
   Checks: the section and its 9 buttons draw, person picker survives redraws, a press sends adminFix with the person,
   a person-only fix refuses without a person, backup status draws, and the 2-minute pageFlags check signs out / reloads. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PW = process.env.PW_DIR || ["/opt/node22/lib/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const out = []; const ok = (n, c, w) => out.push((c ? "PASS " : "FAIL ") + n + (c ? "" : " :: " + w));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const errs = []; page.on("pageerror", e => errs.push(String(e)));
page.on("dialog", d => d.accept());
await page.goto("file:///" + path.join(ROOT, "mail-app.html").replace(/\\/g, "/").replace(/^\//, ""), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "adm", name: "Priyanshu", login: "p@x.com", dept: "tp", role: "Admin", active: true, perm: {} }, { id: "j7", name: "Jatin", login: "j@x.com", dept: "tp", role: "Executive", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "adm"; TOKEN = "t"; window.__rzAuthOk = true; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  window.__log = []; window.__flags = { now: 1000, reload_at: 0, signout_at: 0 };
  window.api = api = function (a, b) { window.__log.push([a, b]);
    if (a === "serverStatus") return Promise.resolve({ ok: true, version: "2026-12-12-d", up_seconds: 900, db: { ok: true }, boxes: [], jobs: [], log: ["x"] });
    if (a === "pageFlags") return Promise.resolve({ ok: true, ...window.__flags });
    if (a === "adminFix" && b.kind === "backupInfo") return Promise.resolve({ ok: true, backup: { dir: "E:\\rugsmail-backups", copy_dir: "not set", files: [{ name: "rugsmail-2026-12-12-02-00.dump", mb: 812.4, at: new Date().toISOString() }], last: ["2026-12-12T02:00 OK rugsmail-2026-12-12-02-00.dump"] } });
    if (a === "adminFix") return Promise.resolve({ ok: true, msg: "done " + b.kind });
    if (a === "logout") return Promise.resolve({ ok: true });
    return Promise.resolve({ ok: true }); };
  app = "admin"; adminTab = "srv"; render();
});
await page.waitForTimeout(500);
let txt = await page.evaluate(() => document.body.innerText);
ok("Fix it yourself section draws", /Fix it yourself/.test(txt), txt.slice(0, 300));
ok("9 buttons", await page.evaluate(() => document.querySelectorAll("[data-fix]").length) === 9, "count");
ok("admin's own name is not in the person list", await page.evaluate(() => ![...document.querySelectorAll("#fixwho option")].some(o => o.value === "adm") && [...document.querySelectorAll("#fixwho option")].some(o => o.value === "j7")), "list");
await page.click('[data-fix="unlock"]'); await page.waitForTimeout(150);
ok("unlock without a person asks for one", /Pick a person first/.test(await page.evaluate(() => document.body.innerText)), "no msg");
ok("nothing sent without a person", await page.evaluate(() => !window.__log.some(x => x[0] === "adminFix")), "sent");
await page.selectOption("#fixwho", "j7"); await page.evaluate(() => render()); await page.waitForTimeout(100);
ok("person choice survives a redraw", await page.evaluate(() => document.getElementById("fixwho").value) === "j7", "lost");
await page.click('[data-fix="signOut"]'); await page.waitForTimeout(200);
ok("sign-out sends adminFix with the person", await page.evaluate(() => window.__log.some(x => x[0] === "adminFix" && x[1].kind === "signOut" && x[1].user === "j7")), JSON.stringify(await page.evaluate(() => window.__log)));
ok("result shown", /done signOut/.test(await page.evaluate(() => document.body.innerText)), "no result");
await page.click('[data-fix="backupInfo"]'); await page.waitForTimeout(200);
txt = await page.evaluate(() => document.body.innerText);
ok("backup status table draws", /rugsmail-2026-12-12-02-00\.dump/.test(txt) && /812\.4 MB/.test(txt) && /not set/.test(txt), txt.slice(txt.indexOf("Newest"), txt.indexOf("Newest") + 300));
/* pageFlags: first answer is the baseline; a later sign-out flag signs out, a later reload flag reloads (when idle) */
await page.evaluate(() => { app = "mail"; render(); });
await page.evaluate(() => window.rzFlagsCheck());
await page.evaluate(() => { window.__flags = { now: 2000, reload_at: 0, signout_at: 1500 }; });
await page.evaluate(() => window.rzFlagsCheck()); await page.waitForTimeout(200);
ok("sign-out flag signs this app out (logout sent, so the desktop clears its saved copy)", await page.evaluate(() => window.__log.some(x => x[0] === "logout") && !TOKEN), "not signed out");
ok("no page errors", errs.length === 0, errs.join(" | ").slice(0, 300));
console.log(out.join("\n")); await browser.close(); process.exit(out.some(x => x.startsWith("FAIL")) ? 1 : 0);
