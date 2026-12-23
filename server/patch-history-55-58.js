// 23 Dec 2026, bugs 55-58, the Gmail history check:
// 55 a database error no longer moves the saved place forward; 56 the mailbox waiting longest is checked first;
// 57 a big backlog is saved page by page; 58 a mail deleted in Gmail is no longer archived in Rugs Email (R13k).
// node server/patch-history-55-58.js
const fs = require("fs"), F = "server/local-server/rugs-mail.bundle.mjs";
let s = fs.readFileSync(F, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
if (s.includes("async function histRound(")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
const a = s.indexOf("async function historySync("), z = s.indexOf("var MAX_FILE", a); if (a < 0 || z < 0) throw new Error("historySync not found");
let f = s.slice(a, z);
const sub = (x, y) => { if (f.split(x).length !== 2) throw new Error("not in historySync: " + x.slice(0, 80)); f = f.replace(x, () => y); };
sub('const { data: st } = await sb.from("rm_mailboxes").select("history_id").eq("mailbox", box).maybeSingle();',
    'const { data: st } = dbUp(await sb.from("rm_mailboxes").select("history_id").eq("mailbox", box).maybeSingle());');
sub('const restart = async (why) => {', '/* __hist55: every database answer is checked, so a failure leaves the saved place where it was */\n  const setAt = async (id) => dbUp(await sb.from("rm_mailboxes").update({ history_id: String(id) }).eq("mailbox", box));\n  const restart = async (why) => {');
sub('await sb.from("rm_mailboxes").update({ history_id: String(pr.historyId) }).eq("mailbox", box);', 'await setAt(pr.historyId);');
/* one page at a time: read it, save it, move the place */
const p0 = f.indexOf("  const msgs = /* @__PURE__ */ new Map();"), p1 = f.indexOf("    let j;\n", p0), p2 = f.indexOf("    if (j.historyId) latest = String(j.historyId);", p1), p3 = f.indexOf("  let changed = 0;", p2);
if ([p0, p1, p2, p3].some(i => i < 0)) throw new Error("historySync shape changed");
const read = f.slice(p1, p2).replace("maxResults=500", "maxResults=100").replace('if (l === "INBOX" || l === "TRASH") {', 'if ((l === "INBOX" || l === "TRASH") && !(l === "INBOX" && sign === "-" && (m.labelIds || []).includes("TRASH"))) {   /* __r13k58: leaving the Inbox because it was deleted is not an archive */');
let apply = f.slice(p3, f.indexOf('  await sb.from("rm_mailboxes").update({ history_id: latest })', p3));
apply = apply.replace("  let changed = 0;\n", "").replace(/const \{ data: t \} = await (sb\.from\("rm_threads"\)[^;]*);/, "const { data: t } = dbUp(await $1);")
  .replace(/const \{ data: ms \} = await (sb\.from\("rm_messages"\)[^;]*);/, "const { data: ms } = dbUp(await $1);")
  .replace(/await (sb\.from\("rm_threads"\)\.update\(patch\)[^;]*);/, "dbUp(await $1);");
if ((apply.match(/dbUp\(/g) || []).length !== 3) throw new Error("thread writes not found");
const body = `  let pt = "", pages = 0, messages = 0, changed = 0;
  do {
    /* __hist57: stop between pages only; what is done stays done. At least one page a round. */
    if (pages && Date.now() - t0 > budget) return { mailbox: box, history: "partial, will continue", messages, threads_changed: changed };
    const msgs = /* @__PURE__ */ new Map();
    const ev = /* @__PURE__ */ new Map();
${read}    const tids = /* @__PURE__ */ new Set();
    const all = [...msgs];
    for (let i = 0; i < all.length; i += 25) await Promise.all(all.slice(i, i + 25).map(async ([id, m]) => {
      const { data } = dbUp(await sb.from("rm_messages").update({ labels: m.labels }).eq("mailbox", box).eq("gmail_id", id).select("gmail_id"));
      if (data && data.length) tids.add(m.tid);
    }));
${apply}    messages += msgs.size;
    pages++;
    pt = j.nextPageToken || "";
    const upto = pt ? (j.history || []).at(-1)?.id : j.historyId;
    if (upto) await setAt(upto);
  } while (pt);
  return { mailbox: box, history: "ok", messages, threads_changed: changed };
}
`;
s = s.slice(0, a) + f.slice(0, p0) + body + s.slice(z);
/* 56: its own function; the order is by the last history check, not the last mail fetch */
const h0 = s.indexOf("  const HIST_MS = 8e3;\n"), h1 = s.indexOf("  for (const d of order) {\n    if (Date.now() - t0 > DEADLINE_MS) break;", h0);
if (h0 < 0 || h1 < 0) throw new Error("history loop not found");
s = s.slice(0, h0) + "  await histRound(order, t0, out);\n" + s.slice(h1);
rep("async function cronRun(t0) {", `/* __hist56: at most four mailboxes a tick, the one waiting longest first, so every mailbox gets its turn */
async function histRound(order, t0, out) {
  const HIST_MS = 8e3;
  const { data: row } = await sb.from("rm_settings").select("value").eq("key", "history_at").maybeSingle();
  const at = { ...row?.value || {} };
  let left = 4;
  for (const d of [...order].sort((x, y) => (at[x.mailbox] || 0) - (at[y.mailbox] || 0))) {
    if (left <= 0 || Date.now() - t0 > HIST_MS) break;
    try {
      if (!await gmailOn(d.mailbox)) continue;
      left--;
      at[d.mailbox] = Date.now();
      out.push(await historySync(d.mailbox, t0, HIST_MS));
    } catch (e) {
      out.push({ mailbox: d.mailbox, history_error: String(e.message).slice(0, 200) });
    }
  }
  await sb.from("rm_settings").upsert({ key: "history_at", value: at, updated_at: (/* @__PURE__ */ new Date()).toISOString() }, { onConflict: "key" });
}
async function cronRun(t0) {`);
fs.writeFileSync(F, crlf ? s.replace(/\n/g, "\r\n") : s);
fs.writeFileSync("server/local-server/version.txt", "2026-12-23-a");
console.log("patched server 2026-12-23-a");
