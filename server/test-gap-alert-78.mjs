/* test-gap-alert-78.mjs - bug 78: a mail the normal sync saved must not be reported as fetched by the missing-mail check. */
import fs from "node:fs";
const src = fs.readFileSync(new URL("./local-server/rugs-mail.bundle.mjs", import.meta.url), "utf8");
const code = src.slice(src.indexOf("/* __gapcheck:start"), src.indexOf("/* __gapcheck:end */"));
const msgs = new Set(["a"]), settings = {}; let late = false, fetched = 0;
const q = table => { const st = { f: {} }, o = { select: () => o, eq: (k, v) => (st.f[k] = v, o), in: (k, v) => (st.in = v, o),
  maybeSingle: async () => ({ data: settings[st.f.key] ? { value: settings[st.f.key] } : null }), upsert: async row => (settings[row.key] = JSON.parse(JSON.stringify(row.value)), {}),
  then: res => res({ data: table === "rm_messages" ? st.in.filter(i => msgs.has(i)).map(g => ({ gmail_id: g })) : [{ mailbox: "x@r.com", last_sync: new Date().toISOString() }] }) }; return o; };
const gmail = async (t, p) => { if (p.startsWith("messages?")) return { messages: ["a", "c"].map(id => ({ id, threadId: "t" + id })) }; fetched++; return { id: "c", threadId: "tc" }; };
const gap = new Function("sb", "gmail", "saveMessage", "rebuildThread", "takeLock", "freeLock", "gToken", "READ", "isOwn", "depts", code + "; return gapCheck;")(
  { from: q }, gmail, async (b, m) => (msgs.add(m.id), { direction: "in" }), async () => {}, async () => { if (late) msgs.add("c"); return true; }, async () => {}, async () => "t", "r", () => false, async () => [{ mailbox: "x@r.com" }]);
let pass = 0, fail = 0; const ck = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + JSON.stringify(why))); };
await gap(Date.now()); late = true; await gap(Date.now()); const s = settings.gap_check.boxes["x@r.com"];
ck("saved by the normal sync meanwhile: not counted as fetched by the check", s.fixed === 0 && !s.fixed_ids.length, s);
ck("and not fetched a second time", fetched === 0, fetched);
ck("and no longer listed as missing", s.left === 0, s);
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
