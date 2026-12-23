/* test-empty-dl-91.mjs - 24 Dec 2026, bug 91: an empty Gmail answer must be an error, never a file. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."); let ok = 0, bad = 0;
const ck = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + JSON.stringify(x))); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(root, "server/local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const a = src.indexOf("      const named = attachments(m.payload)"), z = src.indexOf("      return outA;\n", a); if (a < 0 || z < 0) throw new Error("code not found");
const put = [], run = (size, data) => new Function("p", "m", "mid", "ack", "attachments", "inlineParts", "E", "gTry", "toStdB64", "attPut", "rfc822Raw", "return (async()=>{\n" + src.slice(a, z) + "return outA;})()")(
  { name: "po.pdf", size }, { payload: {} }, "g1", "k", () => [{ name: "po.pdf", size, id: "A1", mime: "application/pdf" }], () => [], Error, async () => data === undefined ? {} : { data }, s => s, async (k, v) => put.push(v), () => "").then(x => x, e => ({ err: e.message }));
let r = await run(100, undefined); ck("an empty answer is an error, not an empty file", /did not send/.test(r.err || ""), r);
ck("it is not kept in the server's copy", put.length === 0, put.length);
r = await run(100, Buffer.alloc(100).toString("base64url")); ck("a whole file is returned", !r.err && !!r.b64 && put.length === 1, r);
r = await run(0, undefined); ck("a file that really is empty still opens", !r.err && r.b64 === "", r);
console.log(ok + " PASS, " + bad + " FAIL"); process.exit(bad ? 1 : 0);
