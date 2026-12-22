/* Bug #51 test: a mail saved in the database must not silently fail to show.
   Runs the real server saveMessage(), rebuildThread() and syncWindow() (or BUNDLE_FILE=...) with a made-up database. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
const must = r => { if (r && r.error) throw new Error(r.error.message); return r; };
const AT = "2026-12-20T10:00:00.000Z";
/* data[table] = rows; down = "table:op" that answers with an error */
function db(data, down = [], wrote = []) {
  return { from: t => { const q = { op: "select", select: () => q, eq: () => q, in: () => q, order: () => q, maybeSingle: () => q, upsert: v => { q.op = "upsert"; q.v = v; return q; },
    then: r => { if (down.includes(t + ":" + q.op)) return r({ data: null, error: { message: "db down" } }); if (q.op === "upsert") wrote.push([t, q.v]); r({ data: data[t] ?? null, error: null }); } }; return q; } };
}
const err = async f => { try { await f(); return ""; } catch (e) { return e.message; } };
const save = down => new Function("sb", "must", "addrs", "partOf", "htmlToText", "attachments", "nameOf", "isOwn", "bigText", cut("async function saveMessage(", "/* __repairEmptyOut") + "return saveMessage;")(
  db({}, down), must, () => ["b@x.com"], () => "hi", s => s, () => [], s => s, () => false, async () => "");
let e = await err(() => save(["rm_messages:upsert"])("a@x.com", { id: "g1", threadId: "t1", internalDate: "1", payload: { headers: [] } }));
ok("a mail that cannot be saved is an error, not 'saved'", /db down/.test(e), "no error");
const msg = { direction: "in", subject: "s", sent_at: AT, labels: [], from_email: "b@x.com" };
const rebuild = (down, wrote) => new Function("sb", "must", "isOwn", "addrs", "log", "AUTO_RE", cut("async function rebuildThread(", "async function syncWindow(") + "return rebuildThread;")(
  db({ rm_messages: [msg] }, down, wrote), must, () => false, () => [], async () => {}, /no-?reply/i);
e = await err(() => rebuild(["rm_threads:upsert"])("a@x.com", "t1", true));
ok("a conversation that cannot be saved is an error", /db down/.test(e), "no error");
const wrote = []; e = await err(() => rebuild(["rm_threads:select"], wrote)("a@x.com", "t1", true));
ok("cannot read its owner: it is not overwritten", /db down/.test(e) && wrote.length === 0, e + " / wrote " + wrote.length);

const run = async (threads, breaks = 0) => { const built = []; let n = 0;
  const fn = new Function("sb", "must", "gmail", "saveMessage", "rebuildThread", "isOwn", "DEADLINE_MS", cut("async function syncWindow(", "async function historyDays(") + "return syncWindow;")(
    db({ rm_messages: [{ gmail_id: "m1", gmail_thread_id: "t1", sent_at: AT, direction: "in" }], rm_threads: threads }), must,
    async () => ({ messages: [{ id: "m1" }] }), async () => ({}), async (b, tid, newIn) => { if (n++ < breaks) throw new Error("db down"); built.push(tid + ":" + newIn); }, () => false, 25000);
  const a = await fn("a@x.com", "t", 1, 2, 25, Date.now()), b = breaks ? await fn("a@x.com", "t", 1, 2, 25, Date.now()) : null; return { a, b, built }; };
let r = await run([]);
ok("saved mail with no conversation: it is built now", r.built.join() === "t1:true", r.built.join());
r = await run([{ gmail_thread_id: "t1", last_msg_at: "2026-12-19T10:00:00.000Z" }]);
ok("conversation older than its newest mail: updated now", r.built.join() === "t1:true", r.built.join());
r = await run([{ gmail_thread_id: "t1", last_msg_at: AT }]);
ok("conversation up to date: left alone", r.built.length === 0, r.built.join());
r = await run([], 1);
ok("building it fails: period not finished, built on the next run", r.a.complete === false && r.built.join() === "t1:true" && r.b.complete === true, JSON.stringify(r));
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
