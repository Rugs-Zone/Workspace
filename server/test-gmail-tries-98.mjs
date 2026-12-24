/* Bug #98: one file request must not try Gmail 12 times, and has a time limit (BUNDLE_FILE=... tests another copy). */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
class E extends Error { constructor(m, s) { super(m); this.code = s; } }
const fast = (f) => { queueMicrotask(f); return 0; };
const run = async (status) => {
  let n = 0, timed = 0;
  const fetch = async (u, o) => { n++; if (o && o.signal) timed++; return { status, ok: status < 400, headers: { get: () => "" }, body: { cancel: async () => {} }, text: async () => (status < 400 ? '{"payload":{}}' : "busy") }; };
  const gmail = new Function("fetch", "E", "setTimeout", cut("async function gmail(tok, path, init2) {", "var addrs = ") + "return gmail;")(fetch, E, fast);
  const fn = new Function("u", "p", "E", "needBox", "attKey", "attGet", "attPut", "gToken", "gmail", "READ", "sb", "rescueMsg", "attachments", "inlineParts", "toStdB64", "rfc822Raw", "setTimeout",
    "return (async () => { switch ('attachment') { " + cut('case "attachment": {', 'case "search": {') + " } })();");
  let err = "";
  try { await fn({}, { gmailId: "m1", mailbox: "a@x.com", name: "PO.pdf" }, E, async () => {}, () => "k", async () => null, async () => {}, async () => "t", gmail, "r", null, null, () => [], () => [], (x) => x, null, fast); }
  catch (e) { err = e.message; }
  return { n, timed, err };
};
let r = await run(429);
ok("Gmail busy: tried at most 4 times", r.n > 1 && r.n <= 4, r.n);
ok("every try has a time limit", r.timed === r.n, r.timed + " of " + r.n);
ok("the error says Gmail was busy", /Gmail 429/.test(r.err), r.err);
let n = 0;
const g = new Function("fetch", "E", "setTimeout", cut("async function gmail(tok, path, init2) {", "var addrs = ") + "return gmail;")(async () => { n++; return { status: 503, body: { cancel: async () => {} } }; }, E, fast);
try { await g("t", "messages/x"); } catch {}
ok("other requests keep their own 3 tries", n === 3, n);
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
