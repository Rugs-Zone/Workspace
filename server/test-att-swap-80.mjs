/* Bug #80 test: attach file A, remove it, attach a DIFFERENT file B with the same name, size and date, Send ->
   the mail must carry B's content, not A's. Real Edge, built mail-app.html (or MAIL_FILE=...), fake server, nothing sent. */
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
  S.threads = []; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
  window.__sent = [];
  window.api = api = function (a, p) { if (a === "send") { window.__sent.push(p); return Promise.resolve({ ok: true, messageId: "fake" + Date.now(), threadId: "1" }); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
});
await page.evaluate(() => compose({ to: "kelly@buyer.com", sub: "Test", box: "teampulse@rugscreation.com", dept: "tp" })); await page.waitForTimeout(700);
// A: attach PO.pdf with content AAAA...  (size 8, date 1700000000000)
const attach = txt => page.evaluate(t => { const inp = document.querySelector("#layer #cat"); const dt = new DataTransfer(); dt.items.add(new File([t], "PO.pdf", { type: "application/pdf", lastModified: 1700000000000 })); inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true })); }, txt);
await attach("AAAAAAAA"); await page.waitForTimeout(600);
ok("file A is attached", await page.evaluate(() => (document.querySelector("#layer #cat")._olk || []).length === 1), "not attached");
await page.evaluate(() => document.querySelector("#layer [data-cfr='0']").click()); await page.waitForTimeout(300);
ok("file A is removed", await page.evaluate(() => (document.querySelector("#layer #cat")._olk || []).length === 0), "still attached");
await attach("BBBBBBBB"); await page.waitForTimeout(600);   // different content, same name, same size, same date
ok("file B is attached", await page.evaluate(() => (document.querySelector("#layer #cat")._olk || []).length === 1), "not attached");
await page.evaluate(() => { const L = document.getElementById("layer"); const ed = L.querySelector("#cb"); ed.innerHTML = "Please see the file."; ed.dispatchEvent(new Event("input", { bubbles: true })); });
await page.evaluate(() => { const L = document.getElementById("layer"); const b = L.querySelector("[data-send]") || [...L.querySelectorAll("button")].find(b => /^\s*Send\s*$/.test(b.textContent)); b.click(); });
await page.waitForTimeout(1500);
const sent = await page.evaluate(() => window.__sent.map(p => ({ files: (p.files || []).map(f => ({ name: f.name, txt: atob(f.b64 || "") })) })));
ok("one mail was sent (fake)", sent.length === 1, "sent " + sent.length + " (a question box may be open)");
const f0 = sent[0] && sent[0].files[0];
ok("the mail carries ONE file", sent[0] && sent[0].files.length === 1, JSON.stringify(sent));
ok("the file content is B's (BBBBBBBB), not A's", f0 && f0.txt === "BBBBBBBB", "content sent: " + (f0 && f0.txt));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
