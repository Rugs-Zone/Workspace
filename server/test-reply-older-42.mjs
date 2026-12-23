/* test-reply-older-42.mjs - 23 Dec 2026, bug 42: a reply to an older mail must carry THAT mail's In-Reply-To and
   References, not the newest mail's. Run: node server/test-reply-older-42.mjs [other-app.html] */
import { boot, ck, done, ROOT } from "./app-harness.mjs"; import fs from "node:fs"; import path from "node:path";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms));
  const go = async (focus) => { S.threads = []; const t = mk("a", {}, ["one", "two", "three"]); t.msgs.forEach((m, i) => m.mid = "<m" + i + "@x>");
    FOC = focus == null ? null : { id: t.id, mi: focus, show: false }; window.__calls.length = 0; sendReply(t, "my reply", "", "", false, false, ""); await wait(600);
    const c = window.__calls.find(x => x.action === "send"); return c ? String(c.replyMid || "") : "not sent"; };
  return { older: await go(0), newest: await go(2), none: await go(null) };
});
ck("replying to the 1st of 3 mails names that mail", r.older === "<m0@x>", r.older);
ck("replying to the newest mail names no other mail", r.newest === "" && r.none === "", r);
ck("no page errors", !errs.length, errs); await browser.close();
/* the server half: the real header code */
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(ROOT, "server/local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const a = src.indexOf("  let threadId, inReplyTo, refs, subject = p.subject"), z = src.indexOf("    const base = ms && ms[0]?.subject", a);
const run = new Function("p", "box", "sb", "dbUp", "return (async()=>{" + src.slice(a, z) + "} return { inReplyTo, refs };})()");
const rows = [0, 1, 2].map(i => ({ rfc_message_id: "<m" + i + "@x>", subject: "s" }));
const q = { select: () => q, eq: () => q, order: async () => ({ data: rows }) }, sb = { from: () => q }, send = (x) => run(Object.assign({ threadId: "t", subject: "s" }, x), "b", sb, v => v);
let h = await send({ replyMid: "<m1@x>" });
ck("server: In-Reply-To is the chosen mail", h.inReplyTo === "<m1@x>", h);
ck("server: References stop at the chosen mail", h.refs === "<m0@x> <m1@x>", h);
h = await send({}); ck("server: without a choice it is the newest, as before", h.inReplyTo === "<m2@x>" && h.refs.endsWith("<m2@x>"), h);
h = await send({ replyMid: "<evil@x>\r\nBcc: a@b.com" }); ck("server: an unknown ID is ignored", h.inReplyTo === "<m2@x>", h);
done();
