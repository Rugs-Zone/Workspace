/* test-speed-labels.mjs - 29 Dec 2026, speed item 2. The Gmail history check (labels changed in Gmail: archived, read,
   restored) used to update ONE mail per database call and read each conversation with 2 calls. It must give the SAME
   result with far fewer calls, and must never lose a mail's read mark because a read stopped at 1000 rows.
   Runs the real server historySync() (or BUNDLE_FILE=other) with a made-up Gmail and the counting database (fake-db.mjs).
   Run: node server/test-speed-labels.mjs */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { fakeDb } from "./fake-db.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ck = (n, c, w) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + JSON.stringify(w))); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return src.slice(i, j); };
class E extends Error { constructor(m, c) { super(m); this.code = c; } }
const code = cut("function dbUp(", "\nasync function deptOfBox(") + "\n" + cut("async function log(", "\n/* __bigbody") + "\n" + cut("async function historySync(", "var MAX_FILE");

/* spec: threads = [{tid, msgs:[{id, labels, dir, from}], folder, unread}], events = [{msg, tid, add, del, now}] */
function world(threads, events, o = {}) {
  const t = { rm_mailboxes: [{ mailbox: "a@x.com", history_id: "100" }], rm_threads: [], rm_messages: [], rm_activity: [] };
  for (const th of threads) {
    t.rm_threads.push({ mailbox: "a@x.com", gmail_thread_id: th.tid, folder: th.folder || "inbox", prev_folder: th.prev || null, unread: !!th.unread });
    for (const m of th.msgs) t.rm_messages.push({ mailbox: "a@x.com", gmail_id: m.id, gmail_thread_id: th.tid, direction: m.dir || "in", from_email: m.from || "buyer@b.com", labels: m.labels || ["INBOX"] });
  }
  const db = fakeDb(t);
  const gmail = async (tok, p) => {
    if (p === "profile") return { historyId: "999" };
    const from = +(p.match(/pageToken=(\d+)/) || [0, 0])[1], size = 100, part = events.slice(from, from + size);
    return { historyId: "999", nextPageToken: from + size < events.length ? String(from + size) : "", history: part.map((r, i) => ({ id: String(101 + from + i),
      labelsAdded: r.add ? [{ labelIds: r.add, message: { id: r.msg, threadId: r.tid, labelIds: r.now || [] } }] : [],
      labelsRemoved: r.del ? [{ labelIds: r.del, message: { id: r.msg, threadId: r.tid, labelIds: r.now || [] } }] : [] })) };
  };
  const historySync = new Function("sb", "gToken", "gmail", "isOwn", "READ", "DEADLINE_MS", "E", code + "\nreturn historySync;")(db, async () => "t", gmail, (x) => x === "me@x.com", "r", 25e3, E);
  return { db, t, run: () => historySync("a@x.com", Date.now(), 8e3) };
}
const th = (t, i) => t.rm_threads.find(r => r.gmail_thread_id === i), ms = (t, id) => t.rm_messages.find(r => r.gmail_id === id);

/* 1. 200 conversations archived in Gmail */
{
  const threads = [], ev = [];
  for (let i = 0; i < 200; i++) { threads.push({ tid: "t" + i, msgs: [{ id: "m" + i, labels: ["INBOX"] }] }); ev.push({ msg: "m" + i, tid: "t" + i, del: ["INBOX"], now: [] }); }
  const w = world(threads, ev), r = await w.run();
  ck("1: answer says ok, 200 mails, 200 conversations changed", r.history === "ok" && r.messages === 200 && r.threads_changed === 200, r);
  ck("1: all 200 archived, old folder kept", w.t.rm_threads.every(x => x.folder === "archive" && x.prev_folder === "inbox"), 0);
  ck("1: all 200 mails got their new labels", w.t.rm_messages.every(x => x.labels.length === 0), 0);
  ck("1: 200 notes 'archived in Gmail', one per conversation", w.t.rm_activity.length === 200 && w.t.rm_activity.every(x => x.text === "Changed in Gmail: archived in Gmail" && x.kind === "n" && x.user_id === null), w.t.rm_activity.length);
  ck("1: the saved place moves on", w.t.rm_mailboxes[0].history_id === "999", w.t.rm_mailboxes[0].history_id);
  ck("1: database calls are few (was 1003 for these 200 conversations; now " + w.db.stats.calls + ")", w.db.stats.calls <= 40, [w.db.stats.calls, w.db.stats.by]);
}
/* 2. read marks both ways; a mail we do not have is ignored; our own mail does not make it unread */
{
  const threads = [], ev = [];
  for (let i = 0; i < 40; i++) { threads.push({ tid: "u" + i, unread: false, msgs: [{ id: "n" + i, labels: ["INBOX"] }] }); ev.push({ msg: "n" + i, tid: "u" + i, add: ["UNREAD"], now: ["INBOX", "UNREAD"] }); }
  for (let i = 0; i < 40; i++) { threads.push({ tid: "r" + i, unread: true, msgs: [{ id: "k" + i, labels: ["INBOX", "UNREAD"] }] }); ev.push({ msg: "k" + i, tid: "r" + i, del: ["UNREAD"], now: ["INBOX"] }); }
  threads.push({ tid: "own", unread: false, msgs: [{ id: "o1", labels: ["INBOX"], from: "me@x.com" }] }); ev.push({ msg: "o1", tid: "own", add: ["UNREAD"], now: ["INBOX", "UNREAD"] });
  ev.push({ msg: "ghost", tid: "ghostThread", add: ["UNREAD"], now: ["UNREAD"] });
  const w = world(threads, ev), r = await w.run();
  ck("2: 40 conversations turn unread", [...Array(40).keys()].every(i => th(w.t, "u" + i).unread === true && th(w.t, "u" + i).folder === "inbox"), 0);
  ck("2: 40 conversations turn read", [...Array(40).keys()].every(i => th(w.t, "r" + i).unread === false), 0);
  ck("2: our own mail never makes a conversation unread", th(w.t, "own").unread === false, th(w.t, "own"));
  ck("2: a mail we do not have changes nothing and creates nothing", !w.t.rm_threads.some(x => x.gmail_thread_id === "ghostThread") && !w.t.rm_messages.some(x => x.gmail_id === "ghost") && r.history === "ok", r);
  ck("2: the mail labels were saved", ms(w.t, "n3").labels.join() === "INBOX,UNREAD" && ms(w.t, "k3").labels.join() === "INBOX", [ms(w.t, "n3").labels, ms(w.t, "k3").labels]);
  ck("2: 80 conversations counted as changed, no notes for read marks", r.threads_changed === 80 && w.t.rm_activity.length === 0, [r.threads_changed, w.t.rm_activity.length]);
  ck("2: database calls are few (was 326; now " + w.db.stats.calls + ")", w.db.stats.calls <= 40, [w.db.stats.calls, w.db.stats.by]);
}
/* 3. long conversations: 30 conversations x 45 mails = 1350 mails read in one go; the one unread mail is the LAST one */
{
  const threads = [], ev = [];
  for (let i = 0; i < 30; i++) {
    const msgs = Array.from({ length: 45 }, (_, k) => ({ id: "L" + String(i).padStart(2, "0") + "_" + String(k).padStart(2, "0"), labels: k === 44 ? ["INBOX", "UNREAD"] : ["INBOX"] }));
    threads.push({ tid: "L" + i, unread: true, msgs }); ev.push({ msg: msgs[0].id, tid: "L" + i, add: ["STARRED"], now: ["INBOX", "STARRED"] });
  }
  const w = world(threads, ev); await w.run();
  ck("3: a conversation whose only unread mail is its last stays unread (no read stopped at 1000 rows)", w.t.rm_threads.every(x => x.unread === true), w.t.rm_threads.filter(x => !x.unread).length);
  ck("3: the label change itself was saved", ms(w.t, "L05_00").labels.join() === "INBOX,STARRED", ms(w.t, "L05_00").labels);
}
/* 4. restored / archived / moved back in Gmail, and the Gmail-trash rule (R13k) */
{
  const threads = [{ tid: "A", folder: "deleted", prev: "archive", msgs: [{ id: "a1", labels: ["TRASH"] }] }, { tid: "B", folder: "archive", msgs: [{ id: "b1", labels: [] }] },
    { tid: "C", folder: "inbox", msgs: [{ id: "c1", labels: ["INBOX"] }] }, { tid: "D", folder: "deleted", prev: null, msgs: [{ id: "d1", labels: ["TRASH"] }] }];
  const ev = [{ msg: "a1", tid: "A", del: ["TRASH"], now: [] }, { msg: "b1", tid: "B", add: ["INBOX"], now: ["INBOX"] }, { msg: "c1", tid: "C", add: ["TRASH"], now: ["INBOX", "TRASH"] }, { msg: "d1", tid: "D", del: ["TRASH"], now: [] }];
  const w = world(threads, ev); await w.run();
  ck("4: restored from Gmail Trash goes back to where it was", th(w.t, "A").folder === "archive", th(w.t, "A"));
  ck("4: moved back to the Inbox in Gmail", th(w.t, "B").folder === "inbox" && th(w.t, "B").prev_folder === "archive", th(w.t, "B"));
  ck("4: deleted in Gmail is NOT deleted here (R13k)", th(w.t, "C").folder === "inbox", th(w.t, "C"));
  ck("4: restored with no earlier folder goes to the Inbox", th(w.t, "D").folder === "inbox", th(w.t, "D"));
  ck("4: the right notes were written", w.t.rm_activity.map(x => x.text).sort().join("|") === ["Changed in Gmail: moved back to Inbox in Gmail", "Changed in Gmail: restored from Trash in Gmail", "Changed in Gmail: restored from Trash in Gmail"].sort().join("|"), w.t.rm_activity.map(x => x.text));
}
/* 5. the database failing: nothing is skipped, the saved place does not move, and the next round finishes the job */
for (const [name, f] of [["saving labels", (t, op) => t === "rm_messages" && op === "update"], ["reading the conversations", (t, op) => t === "rm_threads" && op === "select"], ["reading the mails", (t, op) => t === "rm_messages" && op === "select"], ["saving the folder", (t, op) => t === "rm_threads" && op === "update"]]) {
  const w = world([{ tid: "t1", msgs: [{ id: "m1", labels: ["INBOX"] }] }, { tid: "t2", msgs: [{ id: "m2", labels: ["INBOX"] }] }], [{ msg: "m1", tid: "t1", del: ["INBOX"], now: [] }, { msg: "m2", tid: "t2", del: ["INBOX"], now: [] }]);
  w.db.fail = f; let e = null; try { await w.run(); } catch (x) { e = x; }
  ck("5: " + name + " fails -> an error, the place stays at 100", e && w.t.rm_mailboxes[0].history_id === "100", [e && e.message, w.t.rm_mailboxes[0].history_id]);
  w.db.fail = null; const r = await w.run();
  ck("5: ...next round: both archived and the place moves on", th(w.t, "t1").folder === "archive" && th(w.t, "t2").folder === "archive" && w.t.rm_mailboxes[0].history_id === "999" && r.history === "ok", [th(w.t, "t1").folder, th(w.t, "t2").folder, w.t.rm_mailboxes[0].history_id]);
}
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
