/* Bug #31 test: a temporary Gmail error must not send the same mail twice.
   Runs the real server gmail() and send() (or BUNDLE_FILE=...) against a made-up Gmail. Nothing is sent. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
class E extends Error { constructor(m, c) { super(m); this.code = c; } }
/* a made-up Gmail: "post" says how each send is answered; 503 = error AFTER it may have been accepted */
function world(o = {}) {
  const w = { box: [], posts: 0 };
  const res = (status, j) => ({ ok: status < 300, status, text: async () => JSON.stringify(j), headers: { get: () => "" }, body: { cancel: async () => {} } });
  const fetch = async (url, init) => {
    if (url.includes("messages/send")) {
      const step = (o.post || [])[w.posts++] || "ok";
      const mail = Buffer.from(JSON.parse(init.body).raw, "base64").toString();
      const keep = () => w.box.push({ id: "g" + w.box.length, threadId: "th", mid: (mail.match(/Message-ID: <([^>]+)>/) || [])[1] || "" });
      if (step === "ok") { keep(); return res(200, w.box[w.box.length - 1]); }
      if (step === "kept-503") { keep(); return res(503, {}); }
      if (step === "lost-503") return res(503, {});
      if (step === "kept-cut") { keep(); throw new TypeError("fetch failed"); }
      if (step === "429") return res(429, {});
    }
    if (o.searchDown) return res(403, { error: "no" });
    const want = (decodeURIComponent(url).match(/rfc822msgid:([^&]+)/) || [])[1];
    return res(200, { messages: w.box.filter(m => m.mid === want).map(m => ({ id: m.id, threadId: m.threadId })) });
  };
  const gmail = new Function("fetch", "E", "setTimeout", cut("async function gmail(tok, path, init2) {", "var addrs = ") + "return gmail;")(fetch, E, f => f());
  const helpers = src.includes("function findSent(") ? cut("async function findSent(", "async function send(u, p") : "";
  const mime = o2 => (o2.msgId ? "Message-ID: " + o2.msgId + "\r\n" : "") + "body";
  const q = { select: () => q, eq: () => q, order: () => q, update: () => q, upsert: () => q, then: r => r({ data: null }) };
  w.send = new Function("sb", "E", "threadAccess", "needBox", "dbUp", "oneLine", "mime", "gToken", "gmail", "b64u", "SEND", "READ", "saveMessage", "rebuildThread", "log", "setTimeout",
    helpers + cut("async function send(u, p", "async function gmailOn(") + "return send;")(
    { from: () => q }, E, async () => {}, async () => {}, x => x, s => String(s || ""), mime, async () => "t", gmail, s => Buffer.from(s).toString("base64"), "s", "r",
    async () => ({ gmail_thread_id: "th" }), async () => {}, async () => {}, f => f());
  w.go = async (cid = "abcdefgh-1234", msgId) => { try { const r = await w.send({ id: "u1", name: "A" }, { mailbox: "a@x.com", to: "x@y.com", clientId: cid }, msgId); return { id: r.messageId, err: "" }; } catch (e) { return { id: "", err: e.message, temp: e.temp }; } };
  return w;
}
let w, r;
w = world({ post: ["kept-503"] }); r = await w.go();
ok("error after Gmail took it: one mail only, reported as sent", w.box.length === 1 && r.id === "g0", w.box.length + " mails, " + r.err);
w = world({ post: ["kept-cut"] }); r = await w.go();
ok("connection cut after Gmail took it: one mail, reported as sent", w.box.length === 1 && r.id === "g0", w.box.length + " mails, " + r.err);
w = world({ post: ["lost-503"] }); r = await w.go();
ok("error and Gmail has nothing: not resent, says look in Sent", w.posts === 1 && /look in Sent/.test(r.err), w.posts + " sends, " + r.err);
r = await w.go();
ok("Try again after that: sent once", w.box.length === 1 && r.id === "g0", w.box.length + " " + r.err);
w = world({}); await w.go(); r = await w.go();
ok("Try again of a mail that already went: not sent again", w.box.length === 1 && r.id === "g0", w.box.length + " mails");
w = world({ post: ["429"] }); r = await w.go();
ok("'too many requests' is still retried (nothing was taken)", w.box.length === 1 && r.id === "g0", r.err);
w = world({ searchDown: true }); r = await w.go();
ok("Gmail cannot be checked: nothing sent, try again later", w.posts === 0 && r.temp === true, w.posts + " " + r.err);
w = world({}); await w.go("aaaaaaaa-1"); await w.go("bbbbbbbb-2");
ok("two different mails both go", w.box.length === 2, w.box.length);
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
