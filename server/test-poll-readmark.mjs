/* test-poll-readmark.mjs - 22 Dec 2026. The background mail check on the real built app, with fake people, fake mail and a fake server.
   1) a reply must reach a conversation whose personal read mark differs from the team's shared value (R51)
   2) a real unsaved change of mine is still protected   3) the same data sent again is not redrawn; any real change is.
   Run: node server/test-poll-readmark.mjs [other-app.html] */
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
  const conv = (k, n, over = {}) => ({ row: { mailbox: BOX, gmail_thread_id: "c" + k, subject: "PO " + k, counterpart_email: "b" + k + "@buyer.com", counterpart_name: "Buyer " + k, snippet: "s" + n, last_msg_at: new Date(now - 3600000 + n * 1000).toISOString(), unread: true, owner_id: "jatin", status: "open", folder: "inbox", dept_id: "tp", updated_at: new Date().toISOString(), ...over },
    msgs: Array.from({ length: n }, (_, i) => ({ mailbox: BOX, gmail_thread_id: "c" + k, gmail_id: "g" + k + "_" + i, direction: "in", from_email: "b" + k + "@buyer.com", from_name: "Buyer " + k, sent_at: new Date(now - 3600000 + (i + 1) * 1000).toISOString(), body_text: "Mail " + (i + 1) + " of PO " + k, to_text: BOX })) });
  S.threads = []; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; window.__liveReady = true;
  const T = k => S.threads.find(t => t.id === "tp:c" + k), wait = ms => new Promise(z => setTimeout(z, ms));
  const go = async list => { window.__list = list; polling = false; syncing = false; lastList = lastList || 1; await poll(); await wait(30); };
  window.__marks = [{ t: "*", at: now - 86400000 * 5 }, { m: BOX, t: "c1", at: now - 3600000 + 1000, u: 0 }];  /* read after mail 1, before the reply */        /* I have read c1; the team value still says unread */
  lastList = 1; await go([conv(1, 1), conv(2, 1), conv(3, 1)]); 
  for (let i = 0; i < 80 && T(1) && T(1).unread; i++) await wait(250);                                 /* the app loads my read marks by itself */
  o.markLoaded = !!T(1) && T(1).unread === false; o.otherUnread = T(2).unread;
  await go([conv(1, 2)]); o.replyArrived = T(1).msgs.length; o.unreadAgain = T(1).unread; o.replyOther = 0;
  await go([conv(2, 2)]); o.replyOther = T(2).msgs.length;
  T(3).status = "done"; await go([conv(3, 2)]); o.protectedKept = T(3).status; T(3).status = "open";   /* my unsaved change is not overwritten */
  await go([conv(3, 2)]); o.afterSave = T(3).msgs.length;
  let draws = 0; const _r = renderList; renderList = function () { draws++; return _r.apply(this, arguments); };
  const count = async l => { draws = 0; await go(l); return draws; };
  o.same = await count([conv(2, 2)]); o.sameAgain = await count([conv(2, 2), conv(3, 2)]);
  o.owner = await count([conv(2, 2, { status: "done" })]); o.status = T(2).status;
  o.back = await count([conv(2, 2, { status: "open" })]); o.backStatus = T(2).status;
  o.newReply = await count([conv(2, 3)]); o.n3 = T(2).msgs.length;
  const c = conv(2, 3); c.msgs[2].drive_status = "done"; c.msgs[2].drive_files = [{ name: "a.pdf", link: "https://x" }]; o.file = await count([c]); o.files = (T(2).msgs[2].files || []).length;
  c.acts = [{ mailbox: BOX, gmail_thread_id: "c2", kind: "note", text: "hello", at: new Date().toISOString() }]; o.act = await count([c]); o.hist = T(2).hist.length;
  o.metaSent = window.__calls.filter(x => x.action === "meta").length;
  return o;
});
await browser.close();
let pass = 0, fail = 0; const ck = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n); };
ck("setup: my own read mark is on, others unread", r.markLoaded && r.otherUnread);
ck("a reply reaches a conversation I had already read", r.replyArrived === 2);
ck("... and it shows as unread again", r.unreadAgain === true);
ck("a reply reaches a normal unread conversation", r.replyOther === 2);
ck("my own change that is still saving is not overwritten", r.protectedKept === "done");
ck("the next check brings what was held back", r.afterSave === 2);
ck("the same data sent again: list is not redrawn", r.same === 0 && r.sameAgain === 0);
ck("a colleague's status change is drawn, and back again", r.owner > 0 && r.status === "done" && r.back > 0 && r.backStatus === "open");
ck("a new reply is drawn", r.newReply > 0 && r.n3 === 3);
ck("a file copied to Drive is drawn", r.file > 0 && r.files === 1);
ck("a new activity line is drawn", r.act > 0 && r.hist === 1);
ck("no page errors", !errs.length);
console.log(JSON.stringify(r)); if (errs.length) console.log(errs.join("\n")); console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
