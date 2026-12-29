/* test-speed-meta.mjs - 29 Dec 2026, speed item 1. The "meta" action (moves, owner, done, read marks) used to make
   several database calls PER MAIL, one after another. It must give the SAME result with far fewer calls.
   Runs the real server code (or BUNDLE_FILE=other) with a stand-in database that counts calls (server/fake-db.mjs).
   Run: node server/test-speed-meta.mjs */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { fakeDb } from "./fake-db.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ck = (n, c, w) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + JSON.stringify(w))); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return src.slice(i, j); };
const caseCode = cut('    case "meta": {', '    case "send":');
const helpers = [cut("function dbUp(", "\nasync function deptOfBox("), cut("async function deptOfBox(", "\nasync function needBox("), cut("async function threadAccess(", "\nvar safeUser"),
  cut("var access = ", "\nvar can = "), cut("var can = ", "\n", ), cut("var META_COLS", "\n"), cut("async function log(", "\n/* __bigbody")].join("\n");
class E extends Error { constructor(m, c) { super(m); this.code = c; } }
const build = (db, gm) => new Function("sb", "E", "gmailWrite", "p", "u", helpers + "\nreturn (async()=>{switch('meta'){\n" + caseCode + "\n}})();")
  .bind(null, db, E, gm);

/* world: 2 mailboxes, 2 teams; 90 threads in "box1" (team d1), 30 in "box2" (team d2) */
function world() {
  const t = { rm_departments: [{ id: "d1", mailbox: "box1", name: "Team One" }, { id: "d2", mailbox: "box2", name: "Team Two" }],
    rm_users: [{ id: "u1", name: "Me", dept_id: "d1", active: true }, { id: "a1", name: "Anil", dept_id: "d1", active: true }, { id: "a2", name: "Asha", dept_id: "d1", active: true },
      { id: "z1", name: "Zed", dept_id: "d2", active: true }, { id: "x1", name: "Gone", dept_id: "d1", active: false }],
    rm_threads: [], rm_activity: [] };
  for (let i = 0; i < 90; i++) t.rm_threads.push({ mailbox: "box1", gmail_thread_id: "a" + i, dept_id: null, folder: "inbox", prev_folder: null, unread: i % 2 === 0, owner_id: null, status: "open" });
  for (let i = 0; i < 30; i++) t.rm_threads.push({ mailbox: "box2", gmail_thread_id: "b" + i, dept_id: null, folder: "inbox", prev_folder: null, unread: false, owner_id: null, status: "open" });
  const db = fakeDb(t), gmail = [];
  return { db, t, gmail, run: (changes, user) => build(db, async (box, tid, patch, before) => { gmail.push({ box, tid, patch: { ...patch, updated_at: undefined }, before }); return ["moved"]; })({ changes }, user || ME) };
}
const ME = { id: "u1", role: "Executive", dept_id: "d1", perm: { assign: true, delete: true, transfer: true }, access: { d2: "full" } };
const row = (w, box, id) => w.t.rm_threads.find(r => r.mailbox === box && r.gmail_thread_id === id);
const err = async f => { try { await f(); return null; } catch (e) { return { m: e.message, c: e.code }; } };
const strip = r => { const o = { ...r }; delete o.updated_at; return o; };

/* 1. a big mixed change: 60 archived, 20 given an owner (with a note), 10 marked done, in two mailboxes */
{
  const w = world(), ch = [];
  for (let i = 0; i < 60; i++) ch.push({ mailbox: "box1", threadId: "a" + i, patch: { folder: "archive", prev_folder: "inbox" } });
  for (let i = 60; i < 80; i++) ch.push({ mailbox: "box1", threadId: "a" + i, patch: { owner_id: i % 2 ? "a1" : "a2" }, log: [{ kind: "n", text: "Assigned " + i }] });
  for (let i = 80; i < 90; i++) ch.push({ mailbox: "box1", threadId: "a" + i, patch: { status: "done" } });
  for (let i = 0; i < 30; i++) ch.push({ mailbox: "box2", threadId: "b" + i, patch: { unread: false, folder: "archive", prev_folder: "inbox" } });
  const r = await w.run(ch);
  ck("1: the answer says 120 changed", r.ok === true && r.n === 120, r);
  ck("1: 60 archived with their old folder kept", [...Array(60).keys()].every(i => row(w, "box1", "a" + i).folder === "archive" && row(w, "box1", "a" + i).prev_folder === "inbox"), 0);
  ck("1: 20 got the right owner, nobody else did", [...Array(90).keys()].every(i => row(w, "box1", "a" + i).owner_id === (i >= 60 && i < 80 ? (i % 2 ? "a1" : "a2") : null)), 0);
  ck("1: 10 are done and the done time is set, the rest are untouched", [...Array(90).keys()].every(i => (row(w, "box1", "a" + i).status === "done") === (i >= 80) && (i >= 80) === !!row(w, "box1", "a" + i).done_at), 0);
  ck("1: other mailbox: all 30 archived and read", [...Array(30).keys()].every(i => row(w, "box2", "b" + i).folder === "archive" && row(w, "box2", "b" + i).unread === false), 0);
  ck("1: every changed thread has a new updated_at", w.t.rm_threads.filter(x => x.updated_at).length === 120, w.t.rm_threads.filter(x => x.updated_at).length);
  ck("1: 20 notes written, one per mail, in order", w.t.rm_activity.length === 20 && w.t.rm_activity[0].text === "Assigned 60" && w.t.rm_activity[19].text === "Assigned 79" && w.t.rm_activity[0].user_id === "u1", w.t.rm_activity.length);
  ck("1: Gmail was told for every moved/read mail (90), with the OLD folder", w.gmail.length === 90 && w.gmail.every(g => g.before && g.before.folder === "inbox"), w.gmail.length);
  ck("1: Gmail was told in the order given", w.gmail[0].tid === "a0" && w.gmail[59].tid === "a59" && w.gmail[60].tid === "b0", [w.gmail[0].tid, w.gmail[60].tid]);
  ck("1: database calls are few (was 490 for these 120 mails; now " + w.db.stats.calls + ")", w.db.stats.calls <= 40, [w.db.stats.calls, w.db.stats.by]);
}
/* 2. the same mail twice in one request: the last one wins, and Gmail sees the folder after the first change */
{
  const w = world();
  const r = await w.run([{ mailbox: "box1", threadId: "a1", patch: { folder: "archive", prev_folder: "inbox" } }, { mailbox: "box1", threadId: "a1", patch: { folder: "inbox", prev_folder: "archive" } }]);
  ck("2: last change wins", row(w, "box1", "a1").folder === "inbox" && row(w, "box1", "a1").prev_folder === "archive", row(w, "box1", "a1"));
  ck("2: Gmail told twice, second time knowing it was archived", w.gmail.length === 2 && w.gmail[0].before.folder === "inbox" && w.gmail[1].before.folder === "archive", w.gmail.map(g => g.before));
}
/* 3. a refused change in the middle: the ones before it are saved, the refused one and the rest are not, same message */
{
  const w = world();
  const user = { ...ME, perm: { assign: true, delete: false, transfer: true } };
  const ch = [{ mailbox: "box1", threadId: "a0", patch: { folder: "archive" } }, { mailbox: "box1", threadId: "a1", patch: { folder: "archive" } },
    { mailbox: "box1", threadId: "a2", patch: { folder: "deleted" } }, { mailbox: "box1", threadId: "a3", patch: { folder: "archive" } }];
  const e = await err(() => w.run(ch, user));
  ck("3: no right to delete -> same message and code", e && e.m === "You can't delete mail" && e.c === 403, e);
  ck("3: the two before it are saved", row(w, "box1", "a0").folder === "archive" && row(w, "box1", "a1").folder === "archive", 0);
  ck("3: the refused one and the one after are not", row(w, "box1", "a2").folder === "inbox" && row(w, "box1", "a3").folder === "inbox", 0);
  ck("3: Gmail was told about the two that were saved", w.gmail.length === 2, w.gmail.length);
}
/* 4. owner rules */
{
  let w = world(); let e = await err(() => w.run([{ mailbox: "box1", threadId: "a0", patch: { owner_id: "x1" } }]));
  ck("4: an inactive owner is refused (400)", e && e.m === "That person is not an active user" && e.c === 400, e);
  w = world(); e = await err(() => w.run([{ mailbox: "box1", threadId: "a0", patch: { owner_id: "z1" } }]));
  ck("4: an owner from another team is refused, team named", e && /Zed is not in Team One/.test(e.m) && e.c === 403, e);
  w = world(); e = await err(() => w.run([{ mailbox: "box1", threadId: "a0", patch: { owner_id: "nobody" } }]));
  ck("4: an unknown owner is refused", e && e.m === "That person is not an active user", e);
  w = world(); await w.run([{ mailbox: "box1", threadId: "a0", patch: { owner_id: "z1", dept_id: "d2" } }]);
  ck("4: moving to another team with an owner of that team works", row(w, "box1", "a0").owner_id === "z1" && row(w, "box1", "a0").dept_id === "d2", row(w, "box1", "a0"));
  w = world(); e = await err(() => w.run([{ mailbox: "box1", threadId: "a0", patch: { owner_id: "a1" } }], { ...ME, perm: {} }));
  ck("4: a member may assign inside his own team", !e && row(w, "box1", "a0").owner_id === "a1", e);
  w = world(); e = await err(() => w.run([{ mailbox: "box1", threadId: "a0", patch: { owner_id: "a1" } }], { ...ME, perm: {}, dept_id: "d2" }));
  ck("4: ...but not in somebody else's team (no rights either)", e && e.c === 403, e);
}
/* 5. missing thread / no access / transfer right */
{
  let w = world(); let e = await err(() => w.run([{ mailbox: "box1", threadId: "nope", patch: { folder: "archive" } }]));
  ck("5: unknown conversation -> 404 same message", e && e.m === "Conversation not found" && e.c === 404, e);
  w = world(); e = await err(() => w.run([{ mailbox: "box2", threadId: "b0", patch: { folder: "archive" } }], { ...ME, access: {} }));
  ck("5: no access to that mailbox -> 403 same message", e && e.m === "You don't have access to this conversation" && e.c === 403, e);
  w = world(); e = await err(() => w.run([{ mailbox: "box1", threadId: "a0", patch: { dept_id: "d2" } }], { ...ME, perm: {} }));
  ck("5: transfer without the right -> refused", e && e.m === "You can't transfer mail" && e.c === 403, e);
  w = world(); await w.run([{ mailbox: "box1", threadId: "a0", patch: { dept_id: "d1" } }]);
  ck("5: 'transfer' to its own team stores nothing odd (null)", row(w, "box1", "a0").dept_id === null, row(w, "box1", "a0").dept_id);
  w = world(); const r = await w.run([{ mailbox: "box1", threadId: "a0", patch: { colour: "red", hack: 1 } }]);
  ck("5: columns that are not allowed are ignored, nothing saved", r.ok && r.n === 1 && row(w, "box1", "a0").colour === undefined && !row(w, "box1", "a0").updated_at, row(w, "box1", "a0"));
  w = world(); const r0 = await w.run([]);
  ck("5: an empty list is fine", r0.ok && r0.n === 0 && w.db.stats.calls === 0, [r0, w.db.stats.calls]);
}
/* 6. the database failing */
{
  let w = world(); w.db.fail = (t, op) => t === "rm_threads" && op === "update";
  let e = await err(() => w.run([{ mailbox: "box1", threadId: "a0", patch: { folder: "archive" } }]));
  ck("6: a failed save is an error, nothing pretends it worked", e && /Could not save this change/.test(e.m) && e.c === 503 && row(w, "box1", "a0").folder === "inbox", [e, row(w, "box1", "a0").folder]);
  ck("6: ...and Gmail is not told about a change that was not saved", w.gmail.length === 0, w.gmail.length);
  w = world(); w.db.fail = (t, op) => t === "rm_threads" && op === "select";
  e = await err(() => w.run([{ mailbox: "box1", threadId: "a0", patch: { folder: "archive" } }]));
  ck("6: a failed read is 'try again' (503), nothing saved", e && e.c === 503 && row(w, "box1", "a0").folder === "inbox", e);
}
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
