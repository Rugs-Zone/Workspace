/* test-older-mail-73.mjs - 24 Dec 2026, bug 73: an older mail recovered later must join its conversation,
   even though the newest time did not change. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const t = mk("a", {}, ["second", "third"]); t.last = Math.max(...t.msgs.map(m => m.at));
  const box = t.box, tid = t.id.split(":")[1];
  const row = m => ({ mailbox: box, gmail_thread_id: tid, gmail_id: m.gid, direction: "in", from_email: m.email, from_name: m.from, to_text: box, sent_at: new Date(m.at).toISOString(), body_text: m.body, subject: t.sub, attachments: [] });
  const list = msgs => ({ threads: [{ mailbox: box, gmail_thread_id: tid, subject: t.sub, last_msg_at: new Date(t.last).toISOString(), folder: "inbox", status: "open" }], messages: msgs, activity: [] });
  const gids = () => S.threads.find(x => x.id === t.id).msgs.map(m => m.gid).join();
  const have = t.msgs.map(row), old = { ...have[0], gmail_id: "gold", body_text: "first, recovered", sent_at: new Date(t.msgs[0].at - 3600e3).toISOString() };
  const same = mergeList(list(have)), a = gids();
  const got = mergeList(list([old, ...have])), b = gids();
  return { same, a, got, b, last: S.threads.find(x => x.id === t.id).last === t.last };
});
ck("the same mails again change nothing", r.same === 0, r);
ck("the recovered older mail joins the conversation, first in order", r.got === 1 && r.b.startsWith("gold,") && r.b.split(",").length === 3, r);
ck("the conversation keeps its newest time", r.last, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
