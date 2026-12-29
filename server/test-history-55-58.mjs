/* Bugs #55-58: the Gmail history check. Runs the real server historySync() and histRound() (or BUNDLE_FILE=...)
   with a made-up Gmail and database. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + JSON.stringify(why))); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); return i < 0 || j < 0 ? "" : src.slice(i, j); };

/* records: [{id, msg, tid, now:[labels it has now], add:[..], del:[..]}] */
function world(records, o = {}) {
  const db = { history_id: "100", threads: {}, labelled: [], settings: {} };
  for (const r of records) db.threads[r.tid] ||= { folder: "inbox", prev_folder: null, unread: false };
  const sb = { from: t => { const f = {}; let op = "select", val;
    const q = { select: () => q, eq: (c, v) => { f[c] = v; return q; }, maybeSingle: () => q, in: (c, l) => { f[c] = l; return q; }, order: () => q, range: () => q, insert: v => { op = "insert"; val = v; return q; },   /* 29 Dec 2026: the server now saves/reads in groups (.in) - the stand-in understands that; every check below is unchanged */
      update: v => { op = "update"; val = v; return q; }, upsert: v => { op = "upsert"; val = v; return q; },
      then: res => {
        if (o.broken && o.broken(t, op, f)) return res({ data: null, error: { message: "database down" } });
        if (t === "rm_mailboxes") { if (op === "update") db.history_id = val.history_id; return res({ data: { history_id: db.history_id } }); }
        if (t === "rm_settings") { if (op === "upsert") db.settings[val.key] = JSON.parse(JSON.stringify(val.value)); return res({ data: f.key in db.settings ? { value: db.settings[f.key] } : null }); }
        if (t === "rm_activity") return res({ data: null });
        if (t === "rm_messages") { if (op === "update") { const ids = [].concat(f.gmail_id); db.labelled.push(...ids); return res({ data: ids.map(x => ({ gmail_id: x })) }); } return res({ data: [] }); }
        if (Array.isArray(f.gmail_thread_id)) { const ids = f.gmail_thread_id.filter(x => db.threads[x]); if (op === "update") ids.forEach(x => Object.assign(db.threads[x], val)); return res({ data: ids.map(x => ({ gmail_thread_id: x, ...db.threads[x] })) }); }
        if (op === "update") Object.assign(db.threads[f.gmail_thread_id], val);
        return res({ data: db.threads[f.gmail_thread_id] || null });
      } }; return q; } };
  const PAGE = o.page || 100;
  const gmail = async (tok, p) => {
    if (p === "profile") return { historyId: "999" };
    const start = +p.match(/startHistoryId=(\d+)/)[1], size = Math.min(PAGE, +p.match(/maxResults=(\d+)/)[1]), from = +(p.match(/pageToken=(\d+)/) || [0, 0])[1];
    const left = records.filter(r => r.id > start), part = left.slice(from, from + size);
    if (o.slow) await new Promise(z => setTimeout(z, o.slow));
    return { historyId: "999", nextPageToken: from + size < left.length ? String(from + size) : "", history: part.map(r => ({ id: String(r.id),
      labelsAdded: r.add ? [{ labelIds: r.add, message: { id: r.msg, threadId: r.tid, labelIds: r.now || [] } }] : [],
      labelsRemoved: r.del ? [{ labelIds: r.del, message: { id: r.msg, threadId: r.tid, labelIds: r.now || [] } }] : [] })) };
  };
  class E extends Error { constructor(m, c) { super(m); this.code = c; } }
  const historySync = new Function("sb", "gToken", "gmail", "isOwn", "log", "READ", "DEADLINE_MS", "E",
    cut("function dbUp(", "\n}\n") + "\n}\n" + cut("async function historySync(", "var MAX_FILE") + "return historySync;")(sb, async () => "t", gmail, () => false, async () => {}, "r", 25e3, E);
  return { db, run: (budget = 8e3) => historySync("a@x.com", Date.now(), budget).catch(e => ({ error: e.message })) };
}
const archive = (i, tid = "t" + i) => ({ id: 100 + i, msg: "m" + i, tid, del: ["INBOX"], now: [] });

/* 55 */
for (const [name, broken] of [["saving a label fails", (t, op) => t === "rm_messages" && op === "update"], ["reading the conversation fails", (t, op) => t === "rm_threads" && op === "select"], ["saving the folder fails", (t, op) => t === "rm_threads" && op === "update"]]) {
  let down = true; const w = world([archive(1)], { broken: (t, op, f) => down && broken(t, op, f) });
  await w.run();
  ok("55: " + name + " -> the change is not skipped", w.db.history_id === "100", w.db.history_id);
  down = false; await w.run();
  ok("55: ...and it arrives on the next round", w.db.threads.t1.folder === "archive" && w.db.history_id === "999", [w.db.threads.t1.folder, w.db.history_id]);
}
/* a failed read of the saved place must not restart from "now" */
{ let down = true; const w = world([archive(1)], { broken: (t, op) => down && t === "rm_mailboxes" && op === "select" }); await w.run();
  ok("55: the saved place cannot be read -> it is not reset", w.db.history_id === "100", w.db.history_id); }
/* 57 */
{ const w = world(Array.from({ length: 250 }, (_, i) => archive(i + 1)), { slow: 30 });
  await w.run(1); const first = +w.db.history_id;
  ok("57: a big backlog saves how far it got", first > 100 && first < 999, first);
  let n = 1; while (w.db.history_id !== "999" && n < 10) { await w.run(1); n++; }
  ok("57: ...finishes in later rounds", w.db.history_id === "999" && Object.values(w.db.threads).every(t => t.folder === "archive"), [n, w.db.history_id]);
  ok("57: ...doing each mail only once", w.db.labelled.length === 250, w.db.labelled.length); }
/* 58 */
{ const w = world([{ id: 101, msg: "m1", tid: "t1", del: ["INBOX"], now: ["TRASH"] }, { id: 102, msg: "m1", tid: "t1", add: ["TRASH"], now: ["TRASH"] }, archive(3)], { page: 1 });
  await w.run();
  ok("58: deleted in Gmail -> stays where it is (R13k)", w.db.threads.t1.folder === "inbox", w.db.threads.t1.folder);
  ok("58: ...a real archive still archives", w.db.threads.t3.folder === "archive", w.db.threads.t3.folder); }
/* 56: seven mailboxes, four checks a round; mail fetching never changes their order here */
{ const code = cut("async function histRound(", "async function cronRun("); const seen = {};
  if (code) { const store = {}; const sb = { from: () => { let v; const q = { select: () => q, eq: () => q, maybeSingle: () => q, upsert: x => { v = x; return q; }, then: r => { if (v) store.v = JSON.parse(JSON.stringify(v.value)); r({ data: store.v ? { value: store.v } : null }); } }; return q; } };
    let clock = 1000; const round = new Function("sb", "gmailOn", "historySync", "Date", code + "return histRound;")(sb, async () => true, async b => { seen[b] = (seen[b] || 0) + 1; if (b === "b0") throw new Error("broken box"); return { mailbox: b }; }, class extends Date { static now() { return clock++; } });
    for (let k = 0; k < 7; k++) await round(Array.from({ length: 7 }, (_, i) => ({ mailbox: "b" + i })), clock, []); }
  ok("56: every mailbox gets its history check", Object.keys(seen).length === 7, seen);
  ok("56: ...in turn, a broken one not holding the others back", Object.values(seen).every(n => n === 4), seen); }
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
