/* test-colleague-reply-71.mjs - 24 Dec 2026, bug 71: a colleague writing to us about a buyer is not a reply to the buyer. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."); let ok = 0, bad = 0;
const ck = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + JSON.stringify(x))); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(root, "server/local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const a = src.indexOf("async function rebuildThread(box, tid, newIn) {"), z = src.indexOf("async function syncWindow(", a); if (a < 0 || z < 0) throw new Error("not found");
const BOX = "sales@rugscreation.com", own = e => e.endsWith("@rugscreation.com");
const run = async ms => { let row; const q = data => { const o = { select: () => o, eq: () => o, order: () => o, maybeSingle: () => o, then: f => f({ data }) }; return o; };
  const sb = { from: t => ({ select: () => q(t === "rm_messages" ? ms : null), upsert: r => { row = r; return { then: f => f({ data: null }) }; } }) };
  await new Function("sb", "must", "isOwn", "addrs", "AUTO_RE", "log", src.slice(a, z) + "return rebuildThread;")(sb, r => r, own, s => String(s || "").match(/[^\s,<>]+@[^\s,<>]+/g) || [], /noreply/, async () => {})(BOX, "t1", false); return row; };
const m = (n, from, to, direction, extra) => ({ from_email: from, to_text: to, cc_text: "", direction, sent_at: "2026-12-0" + n, labels: [], subject: "s", ...extra });
const buyer = m(1, "b@buyer.com", BOX, "in"), note = m(2, "ashok@rugscreation.com", BOX, "out"), ours = m(3, BOX, "b@buyer.com", "out", { sent_by: 7 });
let r = await run([buyer, note]); ck("a colleague's internal note is not our reply", r.first_reply_at === null && r.has_out === false, [r.first_reply_at, r.has_out]);
r = await run([buyer, note, ours]); ck("the reply time is that of the real reply", r.first_reply_at === ours.sent_at && r.has_out === true, r.first_reply_at);
r = await run([buyer, m(2, "ashok@rugscreation.com", "b@buyer.com", "out")]); ck("a colleague who writes to the buyer has replied", r.first_reply_at === "2026-12-02" && r.has_out, r.first_reply_at);
r = await run([m(1, "ashok@rugscreation.com", BOX, "out")]); ck("a conversation only among ourselves is as before", r.has_out === true && r.has_in === false, [r.has_out, r.has_in]);
console.log(ok + " PASS, " + bad + " FAIL"); process.exit(bad ? 1 : 0);
