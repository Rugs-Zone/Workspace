/* test-move-fail.mjs - 30 Dec 2026. Junk / Move / Delete / Archive when the SERVER FAILS (no connection, 5xx, 4xx): the mail is put back where it was, the move's history line is dropped,
   a clear message says what happened and why, and the move is NOT sent again later. When the server says yes, nothing is put back.   Run: node server/test-move-fail.mjs [app.html] */
import path from "node:path";
import { boot, ck, done, ROOT } from "./app-harness.mjs";
const FILE = path.resolve(process.argv[2] || path.join(ROOT, "mail-app.html"));
const { browser, page, errs } = await boot(FILE);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), BOX = "teampulse@rugscreation.com", out = {};
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: { delete: true }, access: { tp: "full" } });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; TOKEN = "t"; try { LIVE = true; } catch (e) {} window.__rzAuthOk = true; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const th = []; for (let k = 1; k <= 120; k++) { const at = Date.now() - k * 600000;
    th.push({ id: "tp:" + k, box: BOX, dept: "tp", from: "Buyer " + k, email: "b" + k + "@buyer.com", to: [BOX], sub: "PO " + (1000 + k), pre: "hello", last: at, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false,
      msgs: [{ gid: "g" + k, from: "Buyer " + k, email: "b" + k + "@buyer.com", at, subject: "PO " + k, to: BOX, cc: "", body: "Please confirm PO " + k, atts: [], files: [], light: true, full: false, saved: false, ours: false, by: "" }] }); }
  S.threads = th; S.drafts = []; window.rzDesktop = { version: 1, ask() {}, unread() {}, theme() {}, log() {} };
  let mode = "ok", metaCalls = []; const toasts = [];
  const t0 = toast; toast = function (m) { toasts.push(String(m)); return t0.apply(this, arguments); };
  window.api = api = function (a, p) { if (a === "meta") { metaCalls.push(JSON.stringify(p.changes.map(c => [c.threadId, c.patch.folder]))); if (mode === "net") return Promise.reject(new Error("Failed to fetch")); if (mode === "5xx") return Promise.reject(Object.assign(new Error("Server error 502"), { status: 502 })); if (mode === "4xx") return Promise.reject(Object.assign(new Error("Not allowed"), { status: 403 })); }
    if (a === "list" || a === "more") return new Promise(() => {});   /* the reload after a 4xx must not empty the made-up mailbox */
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
  view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render(); await wait(900);
  const saved = () => S.threads.forEach(t => { metaSaved[t.id] = JSON.stringify(metaOf(t)); t._hn = t.hist.length; });
  const rowsOf = id => document.querySelectorAll('.list .m[data-open="' + id + '"]').length;
  let next = 1;
  const actions = {
    junk: () => { const id = "tp:" + next++; SEL.clear(); SEL.add(id); bulkMove("junk"); return [id]; },
    move: () => { const ids = [0, 1, 2, 3, 4].map(() => "tp:" + next++); SEL.clear(); ids.forEach(i => SEL.add(i)); bulkMove("archive"); return ids; },
    delete: () => { const id = "tp:" + next++; SEL.clear(); SEL.add(id); bulkMove("deleted"); return [id]; },
    archive: () => { const id = "tp:" + next++; document.querySelector('.list .m[data-open="' + id + '"]').click(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "e", bubbles: true })); return [id]; } };
  for (const m of ["ok", "net", "5xx", "4xx"]) for (const a of Object.keys(actions)) {
    mode = m; saved(); await wait(50); toasts.length = 0; metaCalls = [];
    if (a === "archive") { await wait(100); }
    const ids = actions[a](), hl = ids.map(i => S.threads.find(t => t.id === i).hist.length - 1);
    const movedAtOnce = ids.every(i => S.threads.find(t => t.id === i).folder !== "inbox");
    await wait(1500); const k = m + "/" + a;
    const th2 = ids.map(i => S.threads.find(t => t.id === i));
    out[k] = { movedAtOnce, back: th2.every(t => t.folder === "inbox"), stayed: th2.every(t => t.folder !== "inbox"), histBack: th2.every((t, j) => t.hist.length === hl[j]), onScreen: ids.every(i => rowsOf(i) > 0),
      msg: toasts.find(x => /^Not (deleted|archived|moved)/.test(x)) || "", sends: 0 };
    await wait(4500); out[k].sends = metaCalls.filter(c => JSON.parse(c).some(([tid, f]) => f && ids.some(i => i === "tp:" + tid))).length;   /* calls that carry the MOVE itself */
    out[k].gids = metaCalls.length; out[k].calls = metaCalls.slice(0, 3);
  }
  return out;
});
for (const m of ["net", "5xx", "4xx"]) for (const a of ["junk", "move", "delete", "archive"]) { const x = r[m + "/" + a];
  ck(`${m} / ${a}: the row leaves at once, then the mail is back in the Inbox and on the screen`, x && x.movedAtOnce && x.back && x.onScreen, x);
  ck(`${m} / ${a}: a clear message names the action and the reason`, x && /Not (deleted|archived|moved to \w+): the server did not accept it \(.+\)\. \d+ mails? (is|are) back/.test(x.msg), x && x.msg);
  ck(`${m} / ${a}: the move's history line is dropped and the move is sent only once (not retried)`, x && x.histBack && x.sends === 1, x); }
for (const a of ["junk", "move", "delete", "archive"]) { const x = r["ok/" + a]; ck(`server ok / ${a}: the mail stays moved, no 'Not ...' message`, x && x.stayed && !x.msg && x.sends === 1, x); }
ck("no page errors", !errs.length, errs); await browser.close(); done();
