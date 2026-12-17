/* test-deleted-hide.mjs - 17 Dec 2026 (__delhide). In the Deleted folder: Delete key, row bin, right-click Delete and
   ticked-mails Delete only hide the conversation from MY Deleted (prefs.hidDel via savePrefs); nothing else is sent
   (no meta / hideMsg), other folders keep the normal Delete. Run: node server/test-deleted-hide.mjs */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
const PW = ["/opt/npm-tools/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const br = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] }); const page = await br.newPage({ viewport: { width: 1500, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e)));
await page.goto("file://" + path.join(ROOT, "mail-app.html"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; TOKEN = "t"; window.__rzAuthOk = true; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  window.__calls = [];
  window.fetch = async (u, o) => { let b = {}; try { b = JSON.parse(o.body); } catch (e) {} window.__calls.push(b.action); if (b.action === "meta") window.__meta = (window.__meta || []).concat([JSON.stringify(b)]); return new Response(JSON.stringify({ ok: true, threads: [], messages: [], activity: [] }), { status: 200 }); };
  const mk = (k, f) => ({ id: "tp:" + k, box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer " + k, email: "b" + k + "@x.com", to: ["teampulse@rugscreation.com"], sub: "PO " + k, pre: "hi", last: Date.now() - k * 60000, owner: "jatin", status: "open", folder: f, unread: false, hist: [], cats: [], msgs: [{ gid: "g" + k, from: "Buyer " + k, email: "b" + k + "@x.com", at: Date.now() - k * 60000, body: "hello", to: "teampulse@rugscreation.com" }], full: true });
  S.threads = [mk(1, "deleted"), mk(2, "deleted"), mk(3, "deleted"), mk(4, "deleted"), mk(5, "inbox")];
  S.threads.forEach(t => metaSaved[t.id] = JSON.stringify(metaOf(t))); S.prefs = {}; view = { type: "box", dept: "tp", folder: "deleted" }; app = "mail"; render();
});
await page.waitForTimeout(500);
let pass = 0, fail = 0; const ck = (n, c, w) => { console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " - " + w)); c ? pass++ : fail++; };
const st = () => page.evaluate(() => ({ f: S.threads.map(t => t.id + ":" + t.folder), hid: Object.keys((S.prefs || {}).hidDel || {}), calls: window.__calls.slice() }));
// 1. Delete key on the open conversation
await page.evaluate(() => { openId = "tp:1"; window.__calls = []; window.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true })); });
await page.waitForTimeout(1200); let s = await st();
ck("Delete key in Deleted hides it for me", s.hid.includes("tp:1") && s.f.includes("tp:1:purged"), JSON.stringify(s));
const m1 = await page.evaluate(() => (window.__meta || []).join(" "));
ck("only my own settings change: no hideMsg, no shared folder change for it", s.calls.includes("savePrefs") && !s.calls.includes("hideMsg") && !/"threadId":"1","patch":\{[^}]*"folder"/.test(m1), JSON.stringify(s.calls) + m1);
// 2. ticked mails -> Delete
await page.evaluate(() => { SEL.clear(); SEL.add("tp:2"); SEL.add("tp:3"); window.__calls = []; const b = document.createElement("button"); b.dataset.bk = "delete"; document.body.appendChild(b); b.click(); b.remove(); });
await page.waitForTimeout(1200); s = await st();
ck("ticked mails -> Delete hides both for me", s.hid.includes("tp:2") && s.hid.includes("tp:3"), JSON.stringify(s));
ck("no shared change sent", !s.calls.some(a => a === "meta" || a === "hideMsg"), JSON.stringify(s.calls));
// 3. row bin
await page.evaluate(() => { window.__calls = []; const b = document.createElement("button"); b.dataset.qdel = "tp:4"; document.body.appendChild(b); b.click(); b.remove(); });
await page.waitForTimeout(1200); s = await st();
ck("row bin in Deleted hides it for me", s.hid.includes("tp:4"), JSON.stringify(s));
// 4. Undo brings it back
await page.evaluate(() => { phUnhide(["tp:4"]); render(); }); s = await st();
ck("Undo / Recover puts it back in my Deleted", s.f.includes("tp:4:deleted") && !s.hid.includes("tp:4"), JSON.stringify(s));
// 5. Inbox: Delete key keeps the normal move to Deleted (not hidden)
await page.evaluate(() => { view = { type: "box", dept: "tp", folder: "inbox" }; render(); openId = "tp:5"; window.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true })); });
await page.waitForTimeout(800); s = await st();
ck("outside Deleted, Delete is unchanged (not hidden)", !s.hid.includes("tp:5"), JSON.stringify(s));
ck("no page errors", !errs.length, errs.join(" | "));
console.log(pass + " passed, " + fail + " failed"); await br.close(); process.exit(fail ? 1 : 0);
