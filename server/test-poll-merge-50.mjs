/* test-poll-merge-50.mjs - 23 Dec 2026, bug 50. A new reply must arrive even while a change of mine to that conversation
   is not saved yet (or it carries a local note), and my change must be kept. Real built app, fake people, mail and server.
   Run: node server/test-poll-merge-50.mjs [other-app.html] */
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
  lastList = 1; await go([1, 2, 3, 4, 5].map(k => conv(k, 1)));
  /* 1: my change not saved yet + a colleague's owner change + a new reply */
  T(1).status = "done"; T(1).unread = false; await go([conv(1, 2, { owner_id: "ashish", unread: true })]); o.unread = T(1).unread;
  o.n1 = T(1).msgs.length; o.mine = T(1).status; o.theirs = T(1).owner; o.last = T(1).last === Date.parse(at(2));
  window.__calls.length = 0; flushNow(); await wait(30); o.patch = (saved().find(c => c.threadId === "c1") || {}).patch;
  /* 2: a local note that was never saved ("Not sent: ...") */
  T(2).hist.push({ t: "n", txt: "Not sent: test", at: Date.now() }); T(2).msgs.push({ gid: "", failed: true, ours: true, from: "Jatin", email: "jatin@rugscreation.com", at: Date.now(), body: "my unsent reply", atts: [] }); await go([conv(2, 2)]); o.unsent = T(2).msgs.filter(m => m.failed && m.body === "my unsent reply").length;
  o.n2 = T(2).msgs.filter(m => m.gid).length; o.note = T(2).hist.filter(h => h.txt === "Not sent: test").length;
  await go([conv(2, 3)]); o.n2b = T(2).msgs.filter(m => m.gid).length; o.noteB = T(2).hist.filter(h => h.txt === "Not sent: test").length;
  window.__calls.length = 0; flushNow(); await wait(30); o.noteSaved = saved().filter(c => c.threadId === "c2").flatMap(c => c.log).length;
  /* 3: nothing remembered about what is saved */
  delete metaSaved["tp:c3"]; await go([conv(3, 2)]); o.n3 = T(3).msgs.length;
  /* 4: full reload while my change is unsaved */
  T(4).flag = true; window.__list = [1, 2, 3, 4, 5].map(k => conv(k, k === 4 ? 2 : 1)); await loadList(true); o.n4 = T(4).msgs.length; o.flag4 = T(4).flag;
  /* 5: older mail / find path */
  T(5).status = "done"; mergeList({ threads: [conv(5, 2).row], messages: conv(5, 2).msgs, activity: [] }); o.n5 = T(5).msgs.length; o.st5 = T(5).status;
  return o;
});
await browser.close();
let pass = 0, fail = 0; const ck = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n); };
ck("a reply arrives while my change is not saved", r.n1 === 2 && r.last);
ck("... my change is kept", r.mine === "done");
ck("... a colleague's change to another field arrives", r.theirs === "ashish");
ck("... and only my change is saved", !!r.patch && Object.keys(r.patch).join() === "status");
ck("a reply arrives on a conversation with an unsaved local note", r.n2 === 2 && r.n2b === 3);
ck("... the note is kept once and saved once", r.note === 1 && r.noteB === 1 && r.noteSaved === 1);
ck("a reply arrives when the saved state is unknown", r.n3 === 2);
ck("full reload: reply arrives and my change is kept", r.n4 === 2 && r.flag4 === true);
ck("older-mail path: reply arrives and my change is kept", r.n5 === 2 && r.st5 === "done");
ck("a new reply shows as unread even if I had just marked the conversation read", r.unread === true);
ck("my unsent reply is not lost by the refresh", r.unsent === 1);
ck("no page errors", !errs.length);
console.log(JSON.stringify(r)); if (errs.length) console.log(errs.join("\n")); console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
