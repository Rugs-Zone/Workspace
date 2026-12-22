/* Bug #39 test: a database hiccup must not fail a scheduled mail or call the sender "deactivated".
   Runs the real server code cut out of the bundle (or BUNDLE_FILE=...) with a made-up database. Nothing is sent. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
class E extends Error { constructor(m, c) { super(m); this.code = c; } }
const DOWN = { data: null, error: { message: "connection refused" } };
function fakeDb(rows, o) {
  return { from(table) {
    const q = { f: [], op: "select", one: false,
      select() { return q; }, update(v) { q.op = "update"; q.vals = v; return q; },
      eq(c, v) { q.f.push(r => r[c] === v); return q; }, lte(c, v) { q.f.push(r => r[c] <= v); return q; }, order() { return q; }, limit() { return q; }, maybeSingle() { q.one = true; return q; },
      then(res, rej) { return Promise.resolve().then(() => {
        if ((o.down || []).includes(table)) return DOWN;
        if (table !== "rm_scheduled") return { data: o.data && table in o.data ? o.data[table] : table === "rm_users" ? { id: "u1", active: true } : null, error: null };
        const hit = rows.filter(r => q.f.every(f => f(r)));
        if (q.op === "update") { hit.forEach(r => Object.assign(r, q.vals)); return { data: hit.map(r => ({ id: r.id })), error: null }; }
        return { data: hit.map(r => ({ ...r })), error: null }; }).then(res, rej); } };
    return q; } };
}
const past = new Date(Date.now() - 60000).toISOString();
const row = () => ({ id: 1, user_id: "u1", status: "waiting", send_at: past, created_at: past, payload: { mailbox: "teampulse@rugscreation.com", to: "x@buyer.com", subject: "PO 1" } });
const run = async (o, send) => { const rows = [row()]; let calls = 0;
  const fn = new Function("sb", "send", "E", "DEADLINE_MS", "gmail", "gToken", "READ", cut("async function sendScheduled(t0) {", "var low = ") + "return sendScheduled;")(fakeDb(rows, o), async (u, p, id, st) => { calls++; if (send) await send(st || {}); }, E, 25000, async () => ({}), async () => "t", "r");
  await fn(Date.now()); return { status: rows[0].status, error: rows[0].error, calls }; };
const temp = () => Object.assign(new E("The database did not answer", 503), { temp: true });
let r;
r = await run({ down: ["rm_users"] });
ok("database error reading the sender: stays scheduled", r.status === "waiting" && r.calls === 0, r.status + " / " + r.error);
r = await run({ data: { rm_users: null } });
ok("person really gone: Failed, deactivated", r.status === "failed" && /deactivated/.test(r.error) && r.calls === 0, r.status);
r = await run({}, async () => { throw temp(); });
ok("database error before sending: stays scheduled", r.status === "waiting", r.status + " / " + r.error);
r = await run({}, async st => { st.started = true; st.done = true; throw new Error("log failed"); });
ok("error after Gmail accepted it: Sent", r.status === "sent", r.status + " / " + r.error);
r = await run({}, async st => { st.started = true; throw temp(); });
ok("error while Gmail was sending: not put back to be sent again", r.status === "failed", r.status);
r = await run({}, async () => { throw new E("Add who it goes to"); });
ok("an ordinary mistake: Failed, as before", r.status === "failed" && /who it goes to/.test(r.error), r.status);

/* the real checks inside send() */
const helper = src.includes("function dbUp(") ? cut("function dbUp(", "\n}\n") + "\n}\n" : "";
const real = o => new Function("sb", "E", "access",
  helper + cut("async function deptOfBox(box) {", "async function needBox(") + cut("async function threadAccess(", "var safeUser") + "return { deptOfBox, threadAccess };")(fakeDb([], o), E, () => "full");
const err = async p => { try { await p; return null; } catch (e) { return e; } };
let e = await err(real({ down: ["rm_departments"] }).deptOfBox("a@x.com"));
ok("database error is not called 'Unknown mailbox'", !!e && e.temp === true, e && e.message);
e = await err(real({ down: ["rm_threads"] }).threadAccess({}, "a@x.com", "t", "full"));
ok("database error is not called 'Conversation not found'", !!e && e.temp === true, e && e.message);
e = await err(real({ data: { rm_departments: null } }).deptOfBox("a@x.com"));
ok("a really unknown mailbox is still said", !!e && /Unknown mailbox/.test(e.message) && !e.temp, e && e.message);

/* the real send(): marks the moment Gmail is called */
const sendSrc = cut("async function send(u, p, msgId", "async function gmailOn(");
const go = async (o, gmailImpl) => { const st = {}; const calls = [];
  const fn = new Function("sb", "E", "threadAccess", "needBox", "oneLine", "mime", "gToken", "gmail", "b64u", "SEND", "READ", "saveMessage", "rebuildThread", "log", helper + sendSrc + "return send;")(
    fakeDb([], o), E, async () => {}, async () => {}, s => String(s || ""), () => "raw", async () => "t", async (t, q) => { calls.push(q); return gmailImpl ? gmailImpl(q) : { id: "g", threadId: "th" }; }, s => s, "s", "r",
    async () => ({ gmail_thread_id: "th" }), async () => { throw new Error("rebuild failed"); }, async () => {});
  const x = await err(fn({ id: "u1", name: "A" }, o.p || { mailbox: "a@x.com", to: "x@y.com" }, undefined, st)); return { st, e: x, calls }; };
let s = await go({ down: ["rm_messages"], p: { mailbox: "a@x.com", to: "x@y.com", threadId: "t" } });
ok("reply when old mails cannot be read: not sent without its thread", s.calls.length === 0 && s.e?.temp === true, s.calls.length + " " + (s.e && s.e.message));
s = await go({});
ok("send() records that Gmail accepted", s.st.started === true && s.st.done === true, JSON.stringify(s.st));

console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
