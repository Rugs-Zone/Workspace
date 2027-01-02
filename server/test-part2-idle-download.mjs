/* Speed plan C part 2: older mail downloads wait for a quiet moment, lose nothing, and a failed page is retried. Fake data only. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const sleep = ms => new Promise(x => setTimeout(x, ms)), out = {}, BOX = "teampulse@rugscreation.com";
  const row = i => { const at = new Date(Date.now() - (i + 1) * 3600000).toISOString(); return { t: { mailbox: BOX, gmail_thread_id: "fx" + i, subject: "Fake " + i, last_msg_at: at, folder: "inbox", unread: false, counterpart_email: "b" + i + "@buyer.test", counterpart_name: "Buyer " + i, snippet: "hi" },
    m: { mailbox: BOX, gmail_id: "fm" + i, gmail_thread_id: "fx" + i, direction: "in", from_email: "b" + i + "@buyer.test", from_name: "Buyer " + i, sent_at: at, body_text: "hello " + i, attachments: [] } }; };
  const page1 = Array.from({ length: 500 }, (_, i) => row(i)), page2 = Array.from({ length: 3 }, (_, i) => row(600 + i));
  const pack = rs => ({ ok: true, threads: rs.map(x => x.t), messages: rs.map(x => x.m), activity: [], mailboxes: [], now: Date.now(), history_days: 365 });
  // 1) the waiting helper
  let t0 = Date.now(); window.__rzLastIn = 0; await rzIdleWait(5000); out.idleFast = Date.now() - t0;
  t0 = Date.now(); window.__rzLastIn = Date.now(); const spam = setInterval(() => { window.__rzLastIn = Date.now(); }, 100); await rzIdleWait(1500); clearInterval(spam); out.capMs = Date.now() - t0;
  // 2) older-mail download while the person is busy, then quiet
  let more = 0; window.__reply.more = async b => { more++; return pack(more === 1 ? page1 : page2); };
  S.threads = []; for (const k in MORE) delete MORE[k];
  const run = loadMoreBox("tp", "all");
  const spam2 = setInterval(() => { window.__rzLastIn = Date.now(); }, 100);
  await sleep(2500); out.whileBusy = more; clearInterval(spam2);
  await sleep(4200); await run; out.afterQuiet = more; out.threads = S.threads.length;
  // 3) a page that fails: nothing lost, retry finishes
  more = 0; S.threads = []; for (const k in MORE) delete MORE[k]; window.__rzLastIn = 0;
  window.__reply.more = async b => { more++; if (more === 2) return { error: "fake outage" }; return pack(more === 1 ? page1 : page2); };
  await loadMoreBox("tp", "all"); out.keptAfterFail = S.threads.length; out.doneAfterFail = !!(MORE[BOX] && MORE[BOX].done);
  window.__reply.more = async b => { more++; return pack(page2); };
  await loadMoreBox("tp", "all"); out.afterRetry = S.threads.length;
  return out;
});
ck("idle PC: no waiting", r.idleFast < 900, r.idleFast);
ck("busy PC: waiting stops at the limit (never held back for ever)", r.capMs >= 1400 && r.capMs < 2600, r.capMs);
ck("older mail waits while the person is busy (1 page only)", r.whileBusy === 1, r.whileBusy);
ck("after a quiet moment the next page comes and all 503 conversations are there", r.afterQuiet === 2 && r.threads === 503, r);
ck("a failed page loses nothing already loaded", r.keptAfterFail === 500, r.keptAfterFail);
ck("a failed page is not marked as finished", r.doneAfterFail === false, r.doneAfterFail);
ck("retry brings the rest", r.afterRetry === 503, r.afterRetry);
ck("no page errors", errs.length === 0, errs);
await browser.close(); done();
