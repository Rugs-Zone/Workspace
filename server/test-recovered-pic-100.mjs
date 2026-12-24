/* Bug #100: pictures of a recovered mail must be asked for with the recovered Gmail ID (BUNDLE_FILE=... tests another copy). */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
const pics = cut("function inlineParts(p, out = []) {", "async function ");
const rows = [{ gmail_id: "old1", direction: "in", sent_at: "2026-12-01", body_text: "x", from_email: "b@buyer.com" }];
const sb = { from: () => { const q = { select: () => q, eq: () => q, order: () => q, then: (r) => r({ data: rows }) }; return q; } };
const payload = { headers: [], parts: [{ mimeType: "text/html", body: { data: '<img src="cid:pic1">' } }, { mimeType: "image/png", headers: [{ name: "Content-ID", value: "<pic1>" }], body: { attachmentId: "a1", size: 9 } }] };
const threadFull = new Function("sb", "gToken", "gmail", "rescueMsg", "partOf", "htmlToText", "bigText", "READ",
  pics + cut("async function threadFull(", "/* __attcache") + "return threadFull;")(
  sb, async () => "t", async () => { throw Object.assign(new Error("Gmail 404"), { code: 404 }); }, async () => ({ id: "new9", payload }),
  (p, m) => (p.parts.find((x) => x.mimeType === m)?.body.data || ""), (h) => h, async () => "", "r");
const h = (await threadFull("a@x.com", "t1")).messages[0].body_html;
ok("the picture link carries the recovered ID", /rmcid:new9\/pic1/.test(h), h);
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
