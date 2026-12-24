/* test-send-receive-65.mjs - bug 65: Send / Receive must ask Gmail, then reload. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const run = fail => page.evaluate(async fail => {
  window.__calls.length = 0; syncing = false;
  window.__reply.sync = () => fail ? { error: "Server is busy" } : { ok: true };
  window.__reply.list = () => ({ now: new Date().toISOString(), threads: [], messages: [], activity: [], mailboxes: [] });
  syncNow(); await new Promise(z => setTimeout(z, 500));
  return { calls: window.__calls.map(c => c.action + (c.force ? ":force" : "")).filter(a => /^(sync|list)/.test(a)), busy: syncing };
}, fail);
let r = await run(false);
ck("it asks Gmail first, then reloads the list", r.calls[0] === "sync:force" && r.calls.includes("list"), r);
r = await run(true);
ck("if Gmail cannot be asked, the list is still reloaded and the button stops", r.calls.includes("list") && !r.busy, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
