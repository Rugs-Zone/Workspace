/* test-cut-text.mjs - 23 Dec 2026, urgent: mail text shown cut. A list refresh (300-character previews) must never replace
   text that was already on screen. Real built app, fake people, mail and server.   Run: node server/test-cut-text.mjs [other-app.html] */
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
  window.__calls = []; window.__list = []; window.__marks = [];
  window.fetch = async (u, o) => { let b = {}; try { b = JSON.parse(o && o.body || "{}"); } catch (e) {} window.__calls.push(b); let j = { ok: true, value: null, threads: [], messages: [], activity: [], n: 0 };
    if (b.action === "thread") j = Object.assign({ ok: true }, window.__thread);
    if (b.action === "myReads") j = { ok: true, now: Date.now(), rows: window.__marks };
    if (b.action === "list") j = { ok: true, now: Date.now(), mailboxes: [], threads: window.__list.map(x => x.row), messages: window.__list.flatMap(x => x.msgs), activity: window.__list.flatMap(x => x.acts || []) };
    return new Response(JSON.stringify(j), { status: 200, headers: { "content-type": "application/json" } }); };
});
await page.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
const r = await page.evaluate(async () => {
  const BOX = "teampulse@rugscreation.com", now = Date.now(), o = {};
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; TOKEN = "t"; try { LIVE = true; } catch (e) {} window.__rzAuthOk = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const at = n => new Date(now - 3600000 + n * 1000).toISOString(), FULL = (k, i) => "Mail " + k + "-" + i + " " + "word ".repeat(400) + "THE-END";
  const conv = (k, n, over = {}) => ({ row: { mailbox: BOX, gmail_thread_id: "c" + k, subject: "PO " + k, counterpart_email: "b" + k + "@buyer.com", counterpart_name: "Buyer " + k, snippet: "s" + n, last_msg_at: at(n), status: "open", folder: "inbox", ...over },
    msgs: Array.from({ length: n }, (_, i) => ({ mailbox: BOX, gmail_thread_id: "c" + k, gmail_id: "g" + k + "_" + i, direction: "in", from_email: "b" + k + "@buyer.com", from_name: "Buyer " + k, sent_at: at(i + 1), body_text: FULL(k, i).slice(0, 300) })) });
  const answer = (k, n, partial) => ({ partial, why: partial ? "Gmail 503" : "", messages: Array.from({ length: n }, (_, i) => partial || i < n - 3 ? { gmail_id: "g" + k + "_" + i, body_html: "", body_text: FULL(k, i), light: true } : { gmail_id: "g" + k + "_" + i, body_html: "<p>" + FULL(k, i) + "</p>", body_text: FULL(k, i) }) });
  S.threads = []; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; window.__liveReady = true;
  const T = k => S.threads.find(t => t.id === "tp:c" + k), wait = ms => new Promise(z => setTimeout(z, ms));
  const go = async list => { window.__list = list; polling = false; syncing = false; lastList = lastList || 1; await poll(); await wait(80); };
  const whole = m => String(m.body || "").endsWith("THE-END"), all = k => T(k).msgs.map(whole);
  lastList = 1; await go([conv(1, 5), conv(2, 2), conv(3, 1)]);
  /* 1: opened conversation with older mails as summaries, then a refresh */
  window.__thread = answer(1, 5); await liveOpen(T(1)); o.opened = all(1); await go([conv(1, 5, { status: "done" })]); o.status = T(1).status; o.after = all(1); o.light = T(1).msgs.map(m => !!m.light);
  /* 2: Gmail did not answer: the saved copy is shown, then a refresh */
  window.__thread = answer(2, 2, true); await liveOpen(T(2)); o.saved = all(2); await go([conv(2, 2, { status: "done" })]); o.savedAfter = all(2);
  /* 3: a mail I just sent (text and layout still only in the app), then a refresh */
  T(3).msgs.push({ gid: "g3_1", from: "Jatin", by: "jatin", email: "teampulse@rugscreation.com", at: now - 3600000 + 2000, body: FULL(3, 1), html: "<p><b>" + FULL(3, 1) + "</b></p>", ours: true, sig: "" });
  const c = conv(3, 2); c.msgs[1].direction = "out"; c.msgs[1].sent_by = "jatin"; await go([c]); o.sent = whole(T(3).msgs[1]); o.sentHtml = /<b>/.test(T(3).msgs[1].html || "");
  /* 4: a new reply arrives in the conversation I am reading */
  window.__thread = answer(1, 6); open("tp:c1"); await wait(400); await go([conv(1, 6, { status: "open" })]); await wait(900); o.reply = all(1);
  /* 5: a full reload */
  openId=null; window.__thread = answer(1, 6); await liveOpen(T(1), { force: true }); window.__list = [conv(1, 6)]; await loadList(true); o.reload = all(1);
  return o;
});
await browser.close();
let pass = 0, fail = 0; const ck = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n); };
const full = a => !!a && a.every(Boolean);
ck("setup: opening shows every mail whole", full(r.opened) && full(r.saved));
ck("a refresh keeps the text of older mails in an opened conversation", r.status === "done" && full(r.after));
ck("... and they can still be fetched in full later", r.light && r.light[0] === true && r.light[4] === false);
ck("a refresh keeps the saved copy shown when Gmail did not answer", full(r.savedAfter));
ck("a refresh keeps the text and layout of a mail just sent", r.sent && r.sentHtml);
ck("a new reply in the open conversation is shown whole", full(r.reply) && r.reply.length === 6);
ck("a full reload keeps the text too", full(r.reload));
ck("no page errors", !errs.length);
console.log(JSON.stringify(r)); if (errs.length) console.log(errs.join("\n")); console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
