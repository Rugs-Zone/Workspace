/* Bugs #96, #97: a failed Drive copy makes no duplicates, and one mailbox's Drive problem does not stop the others. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + JSON.stringify(why))); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const code = src.slice(src.indexOf("var skipAtt = "), src.indexOf("async function aiHeld()"));
function world(rows, o) {
  const uploads = [];
  const sb = { from: (t) => { const f = []; let upd = null, lim = 1e9; const q = {
    select: () => q, order: () => q, limit: (n) => { lim = n; return q; }, update: (v) => { upd = v; return q; },
    eq: (c, v) => { f.push((r) => r[c] === v); return q; }, neq: (c, v) => { f.push((r) => r[c] !== v); return q; }, lt: (c, v) => { f.push((r) => (r[c] || 0) < v); return q; }, is: (c, v) => { f.push((r) => (r[c] ?? null) === v); return q; },
    then: (res) => { if (t !== "rm_messages") return res({ data: [] }); const hit = rows.filter((r) => f.every((x) => x(r))); if (upd) hit.forEach((r) => Object.assign(r, JSON.parse(JSON.stringify(upd)))); res({ data: JSON.parse(JSON.stringify(hit.slice(0, lim))), error: null }); } }; return q; } };
  const driveCopy = new Function("sb", "gToken", "gmail", "drv", "folder", "addrs", "decodeBase64Url", "MAX_FILE", "DEADLINE_MS", "READ", "DRIVE", code + "return driveCopy;")(
    sb, async (box) => box, async (t, p) => ({ data: p.split("/attachments/")[1] }),
    async (tok) => { if (o.broken === tok) throw new Error("this account has not allowed the app"); if (o.failAt === uploads.length + 1) { o.failAt = 0; throw new Error("Drive 500"); } uploads.push(tok); return { id: "f" + uploads.length, webViewLink: "l" + uploads.length }; },
    async () => "dir", (s) => [s], () => new Uint8Array(1), 2e7, 5e4, "r", "d");
  return { driveCopy, uploads };
}
const mail = (box, id, names, at) => ({ mailbox: box, gmail_id: id, has_attachments: true, drive_status: null, drive_tries: 0, direction: "in", from_email: "b@buyer.com", sent_at: at || "2026-12-24", attachments: names.map((n) => ({ id: n, name: n, mime: "application/pdf", size: 9 })) });
let rows = [mail("a@x.com", "m1", ["one.pdf", "two.pdf", "three.pdf"])];
let w = world(rows, { failAt: 2 });
await w.driveCopy(); await w.driveCopy();
ok("96: each file is uploaded once, also after a failure", w.uploads.length === 3, w.uploads.length);
ok("96: the mail ends up done with all three", rows[0].drive_status === "done" && rows[0].drive_files.filter((f) => f.id).length === 3, rows[0].drive_files);
rows = [mail("bad@x.com", "b1", ["x.pdf"]), mail("good@x.com", "g1", ["y.pdf"])];
w = world(rows, { broken: "bad@x.com" });
let r = await w.driveCopy();
ok("97: the other mailbox is still copied", rows[1].drive_status === "done", rows[1].drive_status);
ok("97: the problem is reported", /not allowed/.test(r.error || ""), r);
ok("97: no retry is used up by a setup problem", !rows[0].drive_tries, rows[0]);
rows = [...Array(5)].map((_, i) => mail("bad@x.com", "b" + i, ["x.pdf"])).concat(mail("good@x.com", "g1", ["y.pdf"]));
w = world(rows, { broken: "bad@x.com" });
await w.driveCopy(); await w.driveCopy();
ok("97: a broken mailbox with many waiting mails does not block the queue", rows[5].drive_status === "done", rows[5].drive_status);
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
