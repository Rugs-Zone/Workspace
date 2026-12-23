/* test-sched-list-46-47.mjs - 23 Dec 2026. Bug 46: the next mail due must always be in the Scheduled list.
   Bug 47: a mail with 15 MB of files that can be sent now can also be sent later. Real server code, stand-in database.
   Run with "46" or "47" to check one of the two. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), only = process.argv[2] || "";
let pass = 0, fail = 0; const ck = (n, c, w) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + w)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const block = (name, next) => src.slice(src.indexOf('    case "' + name + '": {'), src.indexOf('    case "' + next + '": {'));
const run = (name, next, p, sb) => new Function("p", "u", "sb", "E", "threadAccess", "needBox", "dbUp", "return (async()=>{switch(" + JSON.stringify(name) + "){\n" + block(name, next) + "\n}})()")(p, { id: "u" }, sb, Error, async () => {}, async () => {}, v => v);
/* a small stand-in table that really filters, sorts and limits */
function table(rows) { return { from: () => { let r = rows.slice(); const q = {
  select: () => q, eq: (k, v) => (r = r.filter(x => k === "user_id" || x[k] === v), q), in: (k, l) => (r = r.filter(x => l.includes(x[k])), q),
  not: (k, op, l) => (r = r.filter(x => !String(l).replace(/[()"]/g, "").split(",").includes(x[k])), q), neq: (k, v) => (r = r.filter(x => x[k] !== v), q),
  order: (k, o) => (r.sort((a, b) => (a[k] < b[k] ? -1 : 1) * (o && o.ascending === false ? -1 : 1)), q), limit: n => (r = r.slice(0, n), q),
  then: (ok, no) => Promise.resolve({ data: r }).then(ok, no) }; return q; } }; }
const day = n => new Date(Date.UTC(2027, 0, 1) + n * 864e5).toISOString();
if (only !== "47") {
  const rows = [{ id: 1, status: "waiting", send_at: day(1) }];
  for (let i = 0; i < 150; i++) rows.push({ id: 100 + i, status: "waiting", send_at: day(2 + i % 80) });
  for (let i = 0; i < 300; i++) rows.push({ id: 1000 + i, status: "sent", send_at: day(-300 + i) });
  const items = (await run("scheduledList", "scheduledCancel", {}, table(rows))).items;
  ck("46: the next mail due is in the list, at the top", items[0] && items[0].id === 1, JSON.stringify(items[0]));
  ck("46: every waiting mail is listed", items.filter(x => x.status === "waiting").length === 151, items.filter(x => x.status === "waiting").length);
  ck("46: then the latest finished ones, newest first", items[151] && items[151].id === 1299 && items.length === 251, items.length);
}
if (only !== "46") {
  const sb = { from: () => ({ insert: () => ({ select: () => ({ single: async () => ({ data: { id: 7 } }) }) }) }) };
  const send = chars => run("schedule", "scheduledList", { sendAt: new Date(Date.now() + 36e5).toISOString(), payload: { mailbox: "b", html: "x".repeat(200000), files: [{ name: "a", b64: "y".repeat(chars) }] } }, sb).then(r => "id " + r.id, e => e.message);
  let got = await send(Math.ceil(15 * 1048576 / 3) * 4);
  ck("47: 15 MB of files can be scheduled", got === "id 7", got);
  got = await send(32 * 1048576);
  ck("47: far too big is still refused", /too big/i.test(got), got);
}
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
