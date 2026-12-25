/* perf-speed-merge.mjs - 25 Dec 2026: mock catch-up refresh (Codex #131). Run: node server/perf-speed-merge.mjs [app.html] [N] */
import { boot } from "./app-harness.mjs";
const N = +(process.argv[3] || 1500);
const { browser, page } = await boot(process.argv[2]);
const r = await page.evaluate(async (N) => {
  const box = "teampulse@rugscreation.com", at = m => new Date(Date.now() - m * 60000).toISOString();
  const rows = [], msgs = [];
  for (let i = 0; i < N; i++) { rows.push({ mailbox: box, gmail_thread_id: "t" + i, subject: "s" + i, last_msg_at: at(i), status: "open", msg_count: 1 }); msgs.push({ mailbox: box, gmail_thread_id: "t" + i, gmail_id: "m" + i, direction: "in", from_email: "b@buyer.com", sent_at: at(i), body_text: "hello " + i, subject: "s" + i }); }
  let sel = rows, selM = msgs;
  window.__reply.list = () => ({ now: new Date().toISOString(), mailboxes: [], activity: [], messages: selM, threads: sel });
  await loadList(true); const have = S.threads.length;
  const last = Math.max(0, N - 1000); sel = rows.slice(last); selM = msgs.slice(last);   /* the last 1000 again: nothing new */
  const t = []; for (let k = 0; k < 5; k++) { const t0 = performance.now(); await loadList(false); t.push(performance.now() - t0); }
  t.sort((a, b) => a - b); return { N, threadsLoaded: have, after: S.threads.length, catchup1000_ms: +t[2].toFixed(1) };
}, N);
console.log(JSON.stringify(r)); await browser.close();
