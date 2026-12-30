/* test-click-speed.mjs - 30 Dec 2026, click speed 1-5. Archive/Junk/Delete/Move take the row off the screen at once (full redraw ~60 ms later, same result, Undo works);
   a folder switch draws the first 25 conversations and then the rest; the rail and folder list are not rebuilt when unchanged; Send closes the window before the redraw;
   the small localStorage copy is written once per burst and at once on pagehide, in the old format.   Run: node server/test-click-speed.mjs [app.html] */
import path from "node:path";
import { boot, ck, done, ROOT } from "./app-harness.mjs";
const FILE = path.resolve(process.argv[2] || path.join(ROOT, "mail-app.html"));
const { browser, page, errs } = await boot(FILE);
const r = await page.evaluate(async () => {
  window.__ec = 0; const ec = document.execCommand.bind(document); document.execCommand = function () { window.__ec++; return ec.apply(document, arguments); };
  const wait = ms => new Promise(z => setTimeout(z, ms)), o = {}, BOX = "teampulse@rugscreation.com";
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: { delete: true }, access: { tp: "full" } });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; TOKEN = "t"; try { LIVE = true; } catch (e) {} window.__rzAuthOk = true; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const th = []; for (let k = 1; k <= 300; k++) { const at = Date.now() - k * 600000, msgs = [{ gid: "g" + k, from: "Buyer " + k, email: "b" + k + "@buyer.com", at, subject: "PO " + k, to: BOX, cc: "", body: "Please confirm PO " + k, atts: [], files: [], light: true, full: false, saved: false, ours: false, by: "" }];
    th.push({ id: "tp:" + k, box: BOX, dept: "tp", from: "Buyer " + k, email: "b" + k + "@buyer.com", to: [BOX], sub: "PO " + (1000 + k), pre: "hello", last: at, owner: "jatin", status: "open", folder: k % 5 === 0 ? "archive" : "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false, msgs }); }
  S.threads = th; S.drafts = []; window.rzDesktop = { version: 1, ask() {}, unread() {}, theme() {}, log() {} };
  window.api = api = function () { return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render(); await wait(900);
  const rowsOf = id => document.querySelectorAll('.list .m[data-open="' + id + '"]').length, ids = () => [...new Set([...document.querySelectorAll(".list .m[data-open]")].map(x => x.getAttribute("data-open")))];
  /* 1 junk by bulkMove */
  let id = ids()[3]; SEL.clear(); SEL.add(id); bulkMove("junk");
  o.jRowGoneAtOnce = rowsOf(id) === 0; o.jFolder = S.threads.find(t => t.id === id).folder; await wait(400);
  o.jStillGone = rowsOf(id) === 0; o.jListHasOthers = ids().length > 10;
  document.querySelector(".undobar button, .undobar [data-undo]") && document.querySelector(".undobar button, .undobar [data-undo]").click(); await wait(300);
  o.jUndoBack = S.threads.find(t => t.id === id).folder === "inbox" && rowsOf(id) > 0;
  /* 2 key e */
  id = ids()[2]; document.querySelector('.list .m[data-open="' + id + '"]').click(); await wait(400);
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "e", bubbles: true })); o.eRowGone = rowsOf(id) === 0; o.eFolder = S.threads.find(t => t.id === id).folder; await wait(400); o.eStillGone = rowsOf(id) === 0;
  /* 3 move several */
  const five = ids().slice(5, 10); SEL.clear(); five.forEach(x => SEL.add(x)); bulkMove("archive"); o.mAllGone = five.every(x => rowsOf(x) === 0); await wait(400); o.mFolders = five.every(x => S.threads.find(t => t.id === x).folder === "archive");
  /* 4 folder switch: first page small, then the rest */
  document.querySelector('.fi[data-f="archive"]').click(); o.firstConv = ids().length; o.v1 = view.folder; await wait(900); o.fullConv = ids().length; o.cap = _cap; o.ck = _capKey.slice(0, 60); o.ft = window.__rzFillT; o.m1 = document.querySelectorAll(".list .m").length; renderList(); o.m2 = document.querySelectorAll(".list .m").length; o.cr = capRows(listRows()); o.lr = listRows().length; o.st0 = JSON.stringify(rzDrawStats()); renderList(); o.st1 = JSON.stringify(rzDrawStats()); o.m1b = document.querySelectorAll(".list .m").length; window.__rlNoPatch(); o.m3 = document.querySelectorAll(".list .m").length; o.dbg = [_cap, listCap(66), _cap, JSON.stringify([app,view,tab,filt,typeof lfilt==="undefined"?"":lfilt,($("#q")||{}).value||""]) === _capKey]; o.kids = document.querySelector(".list .msgs").childNodes.length; o.more = !!document.querySelector("[data-listmore]"); o.moreTxt = (document.querySelector("[data-listmore]")||{}).textContent; o.v2 = view.folder + ":" + S.threads.filter(t => t.folder === view.folder).length; document.querySelector('.fi[data-f="inbox"]').click(); await wait(900); o.inboxConv = ids().length;
  o.expectConv = Math.min(LIST_PAGE, S.threads.filter(t => t.folder === "inbox").length); o.page = LIST_PAGE;
  /* 5 rail/folders not rebuilt when the same */
  const rail = document.getElementById("rail").firstChild, fol = document.getElementById("folders").firstChild; render(); render(); o.railSame = rail === document.getElementById("rail").firstChild; o.folSame = fol === document.getElementById("folders").firstChild;
  document.querySelector('.fi[data-f="junk"]').click(); await wait(300); o.folChanged = document.querySelector('.fi[data-f="junk"][aria-current="true"]') !== null; document.querySelector('.fi[data-f="inbox"]').click(); await wait(900);
  /* 6 save is batched */
  const setI = Storage.prototype.setItem; let w = 0; Storage.prototype.setItem = function (k) { if (k === KEY) w++; return setI.apply(this, arguments); };
  for (let i = 0; i < 6; i++) save(); o.saveNow = w; await wait(1200); o.saveAfter = w;
  save(); window.dispatchEvent(new Event("pagehide")); o.savePagehide = w; await wait(1000); o.saveNoDouble = w;
  Storage.prototype.setItem = setI; const st = JSON.parse(localStorage.getItem(KEY) || "{}"); o.fmt = ["ui", "drafts", "notifs", "contactEdits"].every(k => k in st || k === "contactEdits");
  /* 7 Send: window closed before the redraw */
  compose({ t: S.threads.find(t => t.folder === "inbox") }); await wait(600);
  const L = document.getElementById("layer"); L.querySelector("#ct").value = "kelly@turner-bianca.com"; L.querySelector("#cb").insertAdjacentHTML("afterbegin", "<div>Hi Kelly, the PO details. Regards</div>");
  let rl = 0; const rlo = renderList; renderList = function () { rl++; return rlo.apply(this, arguments); };
  const b = [...L.querySelectorAll("button")].find(b => b.offsetParent !== null && /^\s*Send\s*$/.test(b.textContent)) || L.querySelector("[data-send]"); b.click();
  o.sendClosed = !document.querySelector("#layer #cb"); o.sendRlAtOnce = rl; await wait(500); o.sendRlLater = rl; renderList = rlo;
  /* 8 editor setup commands run after the window is drawn; the idle warm-up runs once and leaves nothing behind */
  document.getElementById("layer").innerHTML = ""; const ec0 = window.__ec; compose({ t: S.threads.find(t => t.folder === "inbox") }); o.ecSync = window.__ec - ec0; await wait(80); o.ecLater = window.__ec - ec0;
  document.getElementById("layer").innerHTML = ""; document.activeElement && document.activeElement.blur(); for (let i = 0; i < 130 && !window.__rzWarm; i++) await wait(100); o.warmCalls = window.__rzWarm || 0; o.wst = [document.getElementById("layer").innerHTML.length, document.activeElement.tagName, document.hidden]; await wait(1300);
  o.warmLeft = document.querySelectorAll('iframe[aria-hidden="true"][style*="-9999px"], body > div[aria-hidden="true"][style*="-9999px"]').length;
  return o;
});
ck("Junk: the row is off the screen the moment you click (same call)", r.jRowGoneAtOnce, r);
ck("Junk: the mail really is in Junk, and the later redraw does not bring the row back", r.jFolder === "junk" && r.jStillGone && r.jListHasOthers, r);
ck("Junk: Undo puts the mail back in the Inbox and on the screen", r.jUndoBack, r);
ck("Archive key e: row gone at once, mail archived, still gone after the redraw", r.eRowGone && r.eFolder === "archive" && r.eStillGone, r);
ck("Move 5 mails: all 5 rows gone at once and all 5 moved", r.mAllGone && r.mFolders, r);
ck("Folder switch: first draw is small (<= 25 conversations), then the full page comes", r.firstConv <= 25 && r.fullConv >= r.firstConv, r);
ck("Folder switch: the Inbox ends with the same page of conversations as before", r.inboxConv === r.expectConv, r);
ck("Rail and folder list are not rebuilt when nothing changed, and still change when the folder does", r.railSame && r.folSame && r.folChanged, r);
ck("Save: 6 saves = no write at once, one write later", r.saveNow === 0 && r.saveAfter === 1, [r.saveNow, r.saveAfter]);
ck("Save: leaving the page writes at once, once; the saved data keeps the old format", r.savePagehide === 2 && r.saveNoDouble === 2 && r.fmt, [r.savePagehide, r.saveNoDouble, r.fmt]);
ck("Send: the window is closed in the click; the list redraw comes after it", r.sendClosed && r.sendRlAtOnce === 0 && r.sendRlLater >= 1, [r.sendClosed, r.sendRlAtOnce, r.sendRlLater]);
ck("Editor setup commands run after the window is drawn (none in the click, both just after)", r.ecSync === 0 && r.ecLater >= 2, [r.ecSync, r.ecLater]);
ck("Idle warm-up runs once about 6 s after start and leaves no frame behind", r.warmCalls === 1 && r.warmLeft === 0, [r.warmCalls, r.warmLeft, r.wst]);
ck("no page errors", !errs.length, errs); await browser.close(); done();
