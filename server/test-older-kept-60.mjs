/* test-older-kept-60.mjs - 23 Dec 2026, bug 60: older mail loaded by scrolling or search must not vanish at the next full reload.
   Real built app, fake people, mail and server. Run: node server/test-older-kept-60.mjs [other-app.html] */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const FILE = path.resolve(process.argv[2] || path.join(ROOT, "mail-app.html"));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } });
await ctx.route(u => !/^(file|data|blob|about):/i.test(u.toString()), r => r.abort());
const page = await ctx.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 200)));
await page.addInitScript(() => {
  try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {}
  window.__calls = []; window.__list = [];
  window.fetch = async (u, o) => { let b = {}; try { b = JSON.parse(o && o.body || "{}"); } catch (e) {} window.__calls.push(b); let j = { ok: true, value: null, threads: [], messages: [], activity: [], rows: [], n: 0 };
    if (b.action === "list" || b.action === "find") j = { ok: true, now: Date.now(), mailboxes: [], threads: window.__list.map(x => x.row), messages: window.__list.flatMap(x => x.msgs), activity: window.__list.flatMap(x => x.acts || []) };
    return new Response(JSON.stringify(j), { status: 200, headers: { "content-type": "application/json" } }); };
});
await page.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
const r = await page.evaluate(async () => {
  const BOX = "teampulse@rugscreation.com", now = Date.now(), o = {};
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} }, { id: "ashish", name: "Ashish", login: "ashish@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; TOKEN = "t"; try { LIVE = true; } catch (e) {} window.__rzAuthOk = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const at = n => new Date(now - 3600000 + n * 1000).toISOString();
  const conv = (k, n, over = {}) => ({ row: { mailbox: BOX, gmail_thread_id: "c" + k, subject: "PO " + k, counterpart_email: "b" + k + "@buyer.com", counterpart_name: "Buyer " + k, snippet: "s" + n, last_msg_at: at(n), status: "open", folder: "inbox", ...over },
    msgs: Array.from({ length: n }, (_, i) => ({ mailbox: BOX, gmail_thread_id: "c" + k, gmail_id: "g" + k + "_" + i, direction: "in", from_email: "b" + k + "@buyer.com", from_name: "Buyer " + k, sent_at: at(i + 1), body_text: "mail " + (i + 1) })) });
  S.threads = []; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; window.__liveReady = true;
  const T = k => S.threads.find(t => t.id === "tp:c" + k), wait = ms => new Promise(z => setTimeout(z, ms));
  const go = async list => { window.__list = list; polling = false; syncing = false; lastList = lastList || 1; await poll(); await wait(30); };
  const saved = () => window.__calls.filter(x => x.action === "meta").flatMap(x => x.changes);
  const full = async list => { window.__list = list; polling = false; syncing = false; await loadList(true); await wait(30); };
  lastList = 1; await full([10, 11, 12].map(k => conv(k, 1, { last_msg_at: at(1000 + k) })));
  const old = conv(1, 2, { last_msg_at: at(2) }); mergeList({ threads: [old.row], messages: old.msgs, activity: [] }); o.loaded = !!T(1);
  await full([10, 11, 12].map(k => conv(k, 1, { last_msg_at: at(1000 + k) })));
  o.kept = !!T(1) && T(1).msgs.length === 2; o.once = S.threads.filter(t => t.id === "tp:c1").length;
  await full([10, 12].map(k => conv(k, 1, { last_msg_at: at(1000 + k) })));
  o.gone = !T(11); o.still = !!T(1);
  await full([]); o.empty = !T(1) && !T(10);
  return o;
});
await browser.close();
let pass = 0, fail = 0; const ck = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n); };
ck("older mail is loaded", r.loaded);
ck("it is still there after the full reload, once", r.kept && r.once === 1);
ck("a newer conversation the server no longer sends is removed", r.gone);
ck("... and the older one stays through that too", r.still);
ck("when the server sends nothing, nothing old is kept", r.empty);
ck("no page errors", !errs.length);
console.log(JSON.stringify(r)); if (errs.length) console.log(errs.join("\n")); console.log(pass + " PASS, " + fail + " FAIL"); process.exit(fail ? 1 : 0);
