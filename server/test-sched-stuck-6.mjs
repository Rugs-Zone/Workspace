/* Bug #6 test: a scheduled mail must not stay on "Sending" for ever, and must never be sent twice.
   Runs the real server code cut out of the bundle (or BUNDLE_FILE=...) with a made-up table and a made-up Gmail. Nothing is sent. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
class E extends Error { constructor(m, c) { super(m); this.code = c; } }
function fakeDb(rows, hooks) {
  return { from(table) {
    const q = { f: [], op: "select", ret: false, one: false,
      select() { if (q.op === "update") q.ret = true; return q; }, update(v) { q.op = "update"; q.vals = v; return q; },
      eq(c, v) { q.f.push(r => r[c] === v); return q; }, lte(c, v) { q.f.push(r => r[c] <= v); return q; }, order() { return q; }, limit() { return q; }, maybeSingle() { q.one = true; return q; },
      then(res, rej) { return Promise.resolve().then(() => {
        if (table === "rm_users") return { data: { id: "u1", active: true }, error: null };
        const hit = rows.filter(r => q.f.every(f => f(r)));
        if (q.op === "update") { if (hooks.updateError && hooks.updateError(q.vals)) return { data: null, error: { message: "db down" } };
          hit.forEach(r => Object.assign(r, q.vals)); return { data: q.ret ? hit.map(r => ({ id: r.id })) : null, error: null }; }
        const got = hit.map(r => ({ ...r })); return { data: q.one ? got[0] || null : got, error: null }; }).then(res, rej); } };
    return q; } };
}
const ago = min => new Date(Date.now() - min * 60000).toISOString();
const row = (id, status, min) => ({ id, user_id: "u1", status, send_at: ago(min), created_at: ago(min + 60), payload: { mailbox: "teampulse@rugscreation.com", to: "x@buyer.com", subject: "PO " + id } });
/* one "server": keeps its memory between runs, a new one = a restart */
function server(rows, o = {}) {
  const s = { sent: [], asked: [] };
  const send = async (u, p, msgId) => { s.sent.push({ subject: p.subject, msgId }); if (o.during) await o.during(s); };
  const gmail = async (tok, q) => { s.asked.push(decodeURIComponent(q)); if (o.gmailDown) throw new E("Gmail 503"); return o.inGmail && o.inGmail(decodeURIComponent(q)) ? { messages: [{ id: "g1" }] } : {}; };
  const fn = new Function("sb", "send", "E", "DEADLINE_MS", "gmail", "gToken", "READ", cut("async function sendScheduled(t0) {", "var low = ") + "return sendScheduled;")(fakeDb(rows, o), send, E, 25000, gmail, async () => "tok", "read");
  s.run = () => fn(Date.now());
  return s;
}
let rows, s;

let failures = 1;
rows = [row(1, "waiting", 1)]; s = server(rows, { updateError: v => v.status === "sent" && failures-- > 0 }); await s.run();
ok("'Sent' mark fails once: ends as Sent", rows[0].status === "sent" && s.sent.length === 1, rows[0].status);

rows = [row(2, "waiting", 20)]; s = server(rows, { updateError: v => v.status === "sent" }); await s.run();
const id = s.sent[0]?.msgId || "";
ok("each scheduled mail is sent with its own ID", /^<rm-sched-2-\d+@rugscreation\.com>$/.test(id), JSON.stringify(s.sent));
const found = q => !!id && q.includes("rfc822msgid:" + id.replace(/[<>]/g, ""));
s = server(rows, { inGmail: found }); await s.run();
ok("restart after sending: found in Gmail, marked Sent, not sent again", rows[0].status === "sent" && !!rows[0].sent_at && s.sent.length === 0, rows[0].status + " / sent again " + s.sent.length);

rows = [row(3, "sending", 20)]; s = server(rows); await s.run();
ok("restart before sending: Failed with 'check Sent', nothing sent", rows[0].status === "failed" && /check Sent/.test(rows[0].error || "") && s.sent.length === 0, rows[0].status + " " + rows[0].error);

rows = [row(4, "sending", 20)]; s = server(rows, { gmailDown: true }); await s.run();
ok("Gmail cannot be asked: left as it is", rows[0].status === "sending" && s.asked.length === 1, rows[0].status + " asked " + s.asked.length);

rows = [row(5, "sending", 3)]; s = server(rows); await s.run();
ok("stuck for under 10 minutes: left alone", rows[0].status === "sending" && s.asked.length === 0, rows[0].status);

rows = [row(6, "waiting", 30)]; let during = {};
s = server(rows, { during: async me => { await me.run(); during = { status: rows[0].status, asked: me.asked.length }; } }); await s.run();
ok("mail still being sent: not touched by the next run", during.status === "sending" && during.asked === 0 && s.sent.length === 1 && rows[0].status === "sent", JSON.stringify(during) + " " + rows[0].status);

const mime = new Function(cut("function foldAddr(v) {", "async function send(u, p") + "return mime;")();
const base = { from: "a@rugscreation.com", to: "x@buyer.com", subject: "s", html: "h" };
ok("the ID goes into the mail header", mime({ ...base, msgId: "<rm-sched-1-2@rugscreation.com>" }).includes("\r\nMessage-ID: <rm-sched-1-2@rugscreation.com>\r\n"), "no Message-ID");
ok("an ordinary mail gets no extra header", !/Message-ID/i.test(mime(base)), "header present");

console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
