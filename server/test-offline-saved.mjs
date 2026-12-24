/* Work offline in the desktop app: saved files and mail can be asked for from the PC only (node server/test-offline-saved.mjs [app file]). */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  window.__reply.attachment = () => ({ b64: "aGk=" });
  document.body.classList.add("rz-offline");
  const tryIt = async (ver, action) => { if (ver) window.rzDesktop = { version: ver, ask() {}, unread() {}, theme() {}, log() {} }; else delete window.rzDesktop;
    const n = window.__calls.length; try { await api(action, { name: "a" }); } catch (e) { return { err: e.message, sent: window.__calls.slice(n) }; } return { sent: window.__calls.slice(n) }; };
  return { web: await tryIt(0, "attachment"), old: await tryIt(1, "attachment"), now: await tryIt(2, "attachment"), thread: await tryIt(2, "thread"), find: await tryIt(2, "find"), sync: await tryIt(2, "sync") };
});
ck("browser: still nothing is downloaded", /Working offline/.test(r.web.err || "") && !r.web.sent.length, r.web);
ck("older desktop app: the same", /Working offline/.test(r.old.err || "") && !r.old.sent.length, r.old);
ck("new desktop app: a file is asked from the PC only", !r.now.err && r.now.sent.length === 1 && r.now.sent[0].savedOnly === 1, r.now);
ck("and a mail too", r.thread.sent.length === 1 && r.thread.sent[0].savedOnly === 1, r.thread);
ck("search and Send / Receive stay off", /Working offline/.test(r.find.err || "") && /Working offline/.test(r.sync.err || ""), [r.find, r.sync]);
ck("no page errors", !errs.length, errs); await browser.close(); done();
