/* Bug #54 test: the repair after an outage must remember missing mail until it is saved.
   Runs the real server gapCheck() (or BUNDLE_FILE=...) with a made-up Gmail and database. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const i = src.indexOf("var GAP_HOURS"), j = src.indexOf("/* __gapcheck:end */"); if (i < 0 || j < 0) throw new Error("gap check not found");
const H = 3600e3;
function world(mails, broken = {}) {   /* mails: id -> age in hours */
  const stored = new Set(); let state = { boxes: { "a@x.com": { ok_at: new Date(Date.now() - 50 * H).toISOString() } } };
  const sb = { from: t => { let ids = []; const q = { select: () => q, eq: () => q, in: (c, v) => { ids = v; return q; }, maybeSingle: () => q, upsert: v => { state = JSON.parse(JSON.stringify(v.value)); return q; },
    then: r => r({ data: t === "rm_settings" ? { value: state } : t === "rm_messages" ? ids.filter(x => stored.has(x)).map(gmail_id => ({ gmail_id })) : [] }) }; return q; } };
  const gmail = async (tok, p) => { if (p.startsWith("messages?")) { const after = +decodeURIComponent(p).match(/after:(\d+)/)[1] * 1000;
      return { messages: Object.keys(mails).filter(id => Date.now() - mails[id] * H > after).map(id => ({ id, threadId: "t" + id })) }; }
    const id = p.slice(9).split("?")[0]; if (broken[id]) throw Object.assign(new Error("Gmail " + broken[id]), { code: broken[id] }); return { id, threadId: "t" + id }; };
  const gapCheck = new Function("sb", "depts", "gToken", "gmail", "takeLock", "freeLock", "saveMessage", "rebuildThread", "isOwn", "READ", src.slice(i, j) + "return gapCheck;")(
    sb, async () => [{ mailbox: "a@x.com" }], async () => "t", gmail, async () => true, async () => {}, async (b, m) => { stored.add(m.id); return { direction: "in" }; }, async () => {}, () => false, "r");
  return { stored, run: () => gapCheck(Date.now()), rec: () => state.boxes["a@x.com"] };
}
let w = world({ old: 60, new1: 1 });
await w.run(); await w.run();
ok("mail missing from the outage is still fetched on the next round", w.stored.has("old"), "forgotten: " + [...w.stored]);
ok("then nothing is left waiting", w.rec().pending.length === 0, w.rec().pending);
const many = {}; for (let k = 0; k < 100; k++) many["m" + k] = 60;
w = world(many); for (let k = 0; k < 5; k++) await w.run();
ok("more than one round of work: all 100 are fetched", w.stored.size === 100, w.stored.size);
let broken = { old: 500 }; w = world({ old: 60 }, broken); await w.run(); await w.run();
ok("a failed try stays on the list", w.rec().pending.includes("old"), w.rec().pending);
delete broken.old; await w.run();
ok("and is fetched when Gmail works", w.stored.has("old"), "not fetched");
broken = { old: 500 }; w = world({ old: 60 }, broken); for (let k = 0; k < 6; k++) await w.run();
ok("after 3 failed tries an old one is dropped (never for ever)", w.rec().pending.length === 0, w.rec().pending);
w = world({ old: 60 }, { old: 404 }); for (let k = 0; k < 3; k++) await w.run();
ok("a mail Gmail no longer has is dropped", w.rec().pending.length === 0, w.rec().pending);
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
