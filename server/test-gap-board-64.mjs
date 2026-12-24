/* test-gap-board-64.mjs - bug 64: the missing-mail board must not say all match while a mail is still missing. */
import fs from "node:fs"; import { boot, ck, done } from "./app-harness.mjs";
const src = fs.readFileSync(new URL("./local-server/rugs-mail.bundle.mjs", import.meta.url), "utf8");
const code = src.slice(src.indexOf("/* __gapcheck:start"), src.indexOf("/* __gapcheck:end */"));
const msgs = new Set(["a"]), settings = {}; let GM = ["a", "d"], fail = true, tries = 0;
const q = table => { const st = { f: {} }, o = { select: () => o, eq: (k, v) => (st.f[k] = v, o), in: (k, v) => (st.in = v, o),
  maybeSingle: async () => ({ data: settings[st.f.key] ? { value: settings[st.f.key] } : null }), upsert: async row => (settings[row.key] = JSON.parse(JSON.stringify(row.value)), {}),
  then: res => res({ data: table === "rm_messages" ? st.in.filter(i => msgs.has(i)).map(g => ({ gmail_id: g })) : [{ mailbox: "x@r.com", last_sync: new Date().toISOString() }] }) }; return o; };
const gmail = async (t, p) => { if (p.startsWith("messages?")) return { messages: GM.map(id => ({ id, threadId: "t" + id })) }; tries++; if (fail) throw new Error("Gmail 500"); const id = p.split("/")[1].split("?")[0]; return { id, threadId: "t" + id }; };
const gap = new Function("sb", "gmail", "saveMessage", "rebuildThread", "takeLock", "freeLock", "gToken", "READ", "isOwn", "depts", code + "; return gapCheck;")(
  { from: q }, gmail, async (b, m) => (msgs.add(m.id), { direction: "in" }), async () => {}, async () => true, async () => {}, async () => "t", "r", () => false, async () => [{ mailbox: "x@r.com" }]);
const box = () => settings.gap_check.boxes["x@r.com"];
for (let i = 0; i < 4; i++) await gap(Date.now());
GM = ["a"];   /* the mail is now older than the look-back */
await gap(Date.now()); await gap(Date.now());
ck("a mail Gmail would not give stays counted as missing", box().left === 1 && box().gave_up === 1, box());
settings.gap_check.boxes["x@r.com"].retried_at = new Date(Date.now() - 7 * 3600e3).toISOString(); fail = false; await gap(Date.now());
ck("it is tried again later and, once in, the warning goes", box().left === 0 && msgs.has("d"), box());
const { browser, page, errs } = await boot(process.argv[2]);
const h = await page.evaluate(() => { const show = b => { SRV = { version: "v", up_seconds: 1, gap: { at: new Date().toISOString(), hours: 24, behind: [], boxes: { "x@r.com": b } } };
    const d = document.createElement("div"); d.innerHTML = srvHTML(); return (d.querySelector("#gapcheck .lead") || {}).textContent || ""; };
  return { gave: show({ left: 1, gave_up: 1 }), wait: show({ left: 2, gave_up: 0 }), err: show({ error: "Gmail 500" }), ok: show({ left: 0, gave_up: 0 }) }; });
ck("refused mail: the board does not say all match", !/All mailboxes match/.test(h.gave) && /missing/i.test(h.gave), h.gave);
ck("mail not in yet: the board does not say all match", !/All mailboxes match/.test(h.wait), h.wait);
ck("a mailbox that could not be checked: not all match", !/All mailboxes match/.test(h.err), h.err);
ck("nothing missing: all match", /All mailboxes match/.test(h.ok), h.ok);
ck("no page errors", !errs.length, errs); await browser.close(); done();
