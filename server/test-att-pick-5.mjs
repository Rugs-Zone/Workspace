/* Bug #5 test: two files with the same name and nearly the same size must not be swapped.
   Runs the real server "attachment" code (or BUNDLE_FILE=...) with a made-up Gmail mail. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
class E extends Error { }
const part = (id, size, name = "PO.pdf") => ({ id, name, mime: "application/pdf", size });
const ask = async (parts, size, inline = []) => {
  const fn = new Function("u", "p", "E", "needBox", "attKey", "attGet", "attPut", "gToken", "gmail", "READ", "sb", "rescueMsg", "attachments", "inlineParts", "toStdB64", "rfc822Raw",
    "return (async () => { switch ('attachment') { " + cut('case "attachment": {', 'case "search": {') + " } })();");
  try { const r = await fn({}, { gmailId: "m1", mailbox: "a@x.com", name: "PO.pdf", size }, E, async () => {}, () => "k", async () => null, async () => {}, async () => "t",
    async (t, q) => q.includes("/attachments/") ? { data: q.split("/attachments/")[1] } : { payload: {} }, "r", null, null, () => parts, () => inline, x => x, null); return r.b64; }
  catch (e) { return "error: " + e.message; } };
let r = await ask([part("first", 5000), part("second", 5040)], 5040);
ok("nearly same size: the asked file opens", r === "second", r);
r = await ask([part("first", 5000), part("second", 5040)], 5000);
ok("nearly same size: the other one too", r === "first", r);
r = await ask([part("first", 5000), part("second", 5040)], 5020);
ok("size matches neither of two: refuses, no guessing", /^error: .*same name/.test(r), r);
r = await ask([part("only", 5000)], 5030);
ok("one file of that name: opens even if the size is off", r === "only", r);
r = await ask([part("only", 5000)], 5030, [{ aid: "only", name: "PO.pdf", size: 5000 }]);
ok("the same file listed twice is one file", r === "only", r);
r = await ask([part("first", 5000), part("second", 9000)], 0);
ok("no size asked: first one, as before", r === "first", r);
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
