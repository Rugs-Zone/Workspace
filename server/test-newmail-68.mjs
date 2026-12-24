/* test-newmail-68.mjs - bug 68: new mail is counted by message, and the notice is not lost when another refresh fetched it. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const at = m => new Date(Date.now() - m * 60000).toISOString();
  const msg = (id, mins) => ({ mailbox: "teampulse@rugscreation.com", gmail_thread_id: "t1", gmail_id: id, direction: "in", from_email: "b@buyer.com", sent_at: at(mins), body_text: "hi " + id, subject: "s" });
  let list = [];
  window.__reply.list = () => ({ now: new Date().toISOString(), mailboxes: [], activity: [], messages: list, threads: list.length ? [{ mailbox: "teampulse@rugscreation.com", gmail_thread_id: "t1", subject: "s", last_msg_at: at(0), status: "open", msg_count: list.length }] : [] });
  await loadList(false); list = [msg("m1", 1)]; const a = (await loadList(false)).newMail;
  list = [msg("m1", 1), msg("m2", 0), msg("m3", 0), msg("m4", 0)]; const b = (await loadList(false)).newMail;
  const c = (await loadList(false)).newMail;
  S.notifs = []; await poll(); const note = S.notifs.map(n => n.t).join(" | "); S.notifs = []; await poll();
  return { a, b, c, note, again: S.notifs.length };
});
ck("one new mail counts 1", r.a === 1, r.a);
ck("three new mails in one conversation count 3", r.b === 3, r.b);
ck("the same mails again count 0", r.c === 0, r.c);
ck("mail another refresh fetched still raises the notice", /4 new mail/.test(r.note), r.note);
ck("and only once", r.again === 0, r.again);
ck("no page errors", !errs.length, errs); await browser.close(); done();
