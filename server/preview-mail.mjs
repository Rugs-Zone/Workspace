/* SAFE PREVIEW of Rugs Email for a fix, before any push.  Opens the built mail-app.html in a visible Edge window with
   FAKE people and FAKE mail. No sign-in, no internet: every web request is blocked, the server calls are faked, and a
   "send" only prints a line in this terminal. Nothing real is read, changed or sent.
   Usage:  node server/preview-mail.mjs [--old] [--delay=8] [--file=path] [--headless]
     --old        open the version that is on GitHub now (origin/main), to SEE the bug; without it: your built mail-app.html
     --delay=N    seconds the fake attachment download takes (default 8), so you have time to close / switch windows
     --file=path  open another html file
     --headless   no window (used by tests)
   Fake mail: 3 buyers (Buyer 1..3), PO 1..3, each with one PDF (BUYER1-PO.pdf ...) and a 2-mail trail.
   Close the window (or press Ctrl+C here) to stop.                                                                 */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs"; import { execSync } from "node:child_process";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
const arg = n => (process.argv.find(a => a === "--" + n || a.startsWith("--" + n + "=")) || "").split("=")[1] ?? (process.argv.includes("--" + n) ? "1" : "");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
let FILE = arg("file") || path.join(ROOT, "mail-app.html"), label = "YOUR BUILT mail-app.html";
if (arg("old")) { fs.mkdirSync(path.join(ROOT, ".tmp"), { recursive: true }); FILE = path.join(ROOT, ".tmp", "preview-old.html");
  fs.writeFileSync(FILE, execSync("git show origin/main:mail-app.html", { cwd: ROOT, maxBuffer: 1 << 28 })); label = "OLD version from GitHub (origin/main) - the bug should show"; }
const DELAY = (+arg("delay") || 8) * 1000, HEADLESS = !!arg("headless");
console.log("\nPREVIEW: " + label + "\nFake data only. Web access blocked. Nothing can be sent. Attachment download takes " + DELAY / 1000 + " s.\n");
const browser = await chromium.launch({ executablePath: CHROME, headless: HEADLESS, args: ["--no-sandbox", "--window-size=1500,900"] });
const ctx = await browser.newContext({ viewport: HEADLESS ? { width: 1500, height: 900 } : null });
await ctx.route(u => !/^(file|data|blob|about):/i.test(u.toString()), r => r.abort());          // no web request leaves this PC
const page = await ctx.newPage();
await page.exposeFunction("__fakeLog", m => console.log("[fake server] " + m));
page.on("pageerror", e => console.log("[page error] " + String(e).slice(0, 200)));
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + FILE, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(delay => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} }, { id: "shubham", name: "Shubham", login: "shubham@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse (FAKE)", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const mk = k => { const at = Date.now() - k * 3600000, mm = (i, from, em, ours) => ({ gid: "g" + k + "_" + i, from, email: em, at: at + i * 60000, subject: "PO " + k, to: "teampulse@rugscreation.com", cc: "", body: "Hello, please see PO " + k + " and confirm the date.", atts: i === 0 ? [{ name: "BUYER" + k + "-PO.pdf", size: 52000, mime: "application/pdf" }] : [], files: [], light: true, ours, by: ours ? "jatin" : "" });
    return { id: "tp:" + k, box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer " + k, email: "buyer" + k + "@buyer" + k + ".com", to: ["teampulse@rugscreation.com"], sub: "PO " + k + " - FAKE test mail", pre: "Hello, please see PO " + k, last: at + 60000, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false,
      msgs: [mm(0, "Buyer " + k, "buyer" + k + "@buyer" + k + ".com", false), mm(1, "Jatin", "teampulse@rugscreation.com", true)] }; };
  S.threads = [mk(1), mk(2), mk(3)]; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  window.api = api = function (a, p) {
    if (a === "attachment") { window.__fakeLog("download of " + (p && p.name) + " started (finishes in " + delay / 1000 + " s)"); return new Promise(res => setTimeout(() => { window.__fakeLog("download of " + (p && p.name) + " finished"); res({ ok: true, b64: btoa("FAKE PDF CONTENT of " + (p && p.name)), mime: "application/pdf", name: p && p.name }); }, delay)); }
    if (a === "send" || a === "reply" || a === "forward") { const c = JSON.parse(JSON.stringify(p || {}, (k, v) => typeof v === "string" && v.length > 80 ? v.slice(0, 40) + "...(" + v.length + " chars)" : v));
      window.__fakeLog("FAKE SEND (" + a + ", nothing really sent): to=" + JSON.stringify(c.to) + " cc=" + JSON.stringify(c.cc) + " subject=" + JSON.stringify(c.subject) + " files=" + JSON.stringify((c.files || c.attachments || []).map(f => f && (f.name || f.filename)))); return Promise.resolve({ ok: true, messageId: "fake" + Date.now(), threadId: "1" }); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
  document.title = "PREVIEW (fake data) - Rugs Email";
}, DELAY);
console.log("Window is open. Close it (or press Ctrl+C here) when you are done.");
if (HEADLESS) { await page.waitForTimeout(500); await browser.close(); console.log("headless check OK"); }
else { page.on("close", async () => { await browser.close().catch(() => {}); process.exit(0); }); await new Promise(() => {}); }
