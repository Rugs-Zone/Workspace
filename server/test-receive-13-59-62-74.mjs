/* Bugs #13, #59, #62, #74: receiving. Runs the real server code (or BUNDLE_FILE=... / LIST_FILE=...) with made-up Gmail and database. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + JSON.stringify(why))); };
const read = (env, f) => fs.readFileSync(process.env[env] || path.join(here, "local-server", f), "utf8").replace(/\r\n/g, "\n");
const src = read("BUNDLE_FILE", "rugs-mail.bundle.mjs"), list = read("LIST_FILE", "rugs-mail-list.bundle.mjs");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return src.slice(i, j); };

/* 59: 12,000 message ids in one period, newest first */
{ const ids = Array.from({ length: 12000 }, (_, i) => "m" + i), asked = [];
  const sb = { from: () => { let v = []; const q = { select: () => q, eq: () => q, in: (c, x) => { v = x; return q; }, then: r => r({ data: v.filter(x => +x.slice(1) < 11990).map(gmail_id => ({ gmail_id })) }) }; return q; } };
  const gmail = async (t, p) => { if (p.startsWith("messages?")) { asked.push(decodeURIComponent(p)); const n = +p.match(/maxResults=(\d+)/)[1], from = +(p.match(/pageToken=(\d+)/) || [0, 0])[1];
      return { messages: ids.slice(from, from + n).map(id => ({ id })), nextPageToken: from + n < ids.length ? String(from + n) : "" }; } return { id: p.slice(9).split("?")[0], threadId: "t" }; };
  const got = [];
  const syncWindow = new Function("sb", "gmail", "saveMessage", "rebuildOrRetry", "SYNC_FAILS", "isOwn", "DEADLINE_MS", cut("async function syncWindow(", "async function rebuildOrRetry(") + "return syncWindow;")(
    sb, gmail, async (b, m) => { got.push(m.id); return { direction: "in" }; }, async () => true, new Map(), () => false, 25e3);
  const r = await syncWindow("a@x.com", "t", 1, 2, 100, Date.now());
  ok("59: the oldest mails past 5,000 are fetched too", got.length === 10 && r.complete, { got: got.length, scanned: r.scanned, complete: r.complete });
  ok("62: the mail check does not ask Gmail for drafts", asked[0].includes("-in:drafts"), asked[0]); }
ok("62: the missing-mail check does not ask for drafts either", /-in:drafts/.test(cut("async function gapList(", "async function gapCheck(")), "no -in:drafts");
/* 13: "now" must be the time the question was asked, not the time the database finished answering */
for (const [name, s] of [["list function", list], ["main function", src]]) {
  const j = s.indexOf(name === "list function" ? "const since = p.since" : "case \"list\": {"), part = s.slice(j - 200, j + 3000);
  if (j < 0) continue;
  ok("13: " + name + " notes the time before it reads the database", /const asked = Date\.now\(\);/.test(part) && /now: asked\b/.test(part) && part.indexOf("const asked") < part.search(/\.rpc\("rm_list"|from\("rm_threads"\)\.select\("\*"\)/), "uses the time after");
}
/* 74: one job at a time, even when it runs longer than 65 s */
{ const row = { updated_at: "2000-01-01T00:00:00Z" }; let now = Date.parse("2026-12-23T10:00:00Z"); const timers = [];
  class D extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const sb = { from: () => { let val, lt; const q = { upsert: () => q, update: v => { val = v; return q; }, eq: () => q, lt: (c, x) => { lt = x; return q; }, select: () => q,
    then: r => { let data = []; if (val && (!lt || row.updated_at < lt)) { row.updated_at = val.updated_at; data = [{ key: "sync_lock" }]; } r({ data }); } }; return q; } };
  const i = src.indexOf("var LOCK_BEAT"), a = i < 0 ? src.indexOf("async function takeLock(") : i, z = src.indexOf("\n}", src.indexOf("async function freeLock(")) + 2;
  const L = new Function("sb", "Date", "setInterval", "clearInterval", src.slice(a, z) + "\nreturn { takeLock, freeLock };")(sb, D, fn => { const t = { fn, on: true }; timers.push(t); return t; }, t => { if (t) t.on = false; });
  const pass_ = async ms => { for (let k = 0; k < ms / 2e4; k++) { now += 2e4; for (const t of timers) if (t.on) await t.fn(); } };
  ok("74: the first job gets the lock", await L.takeLock(), false);
  await pass_(100e3); ok("74: a second job cannot start while the first still runs after 100 s", !await L.takeLock(), "two at once");
  await L.freeLock(); ok("74: when it ends, the next job can start", await L.takeLock(), false);
  await pass_(15 * 60e3); ok("74: a job stuck for 15 minutes does not block mail for ever", await L.takeLock(), false); }
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
