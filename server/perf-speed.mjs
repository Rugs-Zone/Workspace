/* perf-speed.mjs - 25 Dec 2026: speed measurements on a MOCK mailbox (no real mail). Run: node server/perf-speed.mjs [app.html] [N]
   Prints median milliseconds for the routines Codex #130-#133 named. */
import { boot } from "./app-harness.mjs";
const N = +(process.argv[3] || 1500);
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate((N) => {
  const med = a => { a = a.slice().sort((x, y) => x - y); return +a[a.length >> 1].toFixed(2); };
  const time = (fn, n = 5) => { const a = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); fn(); a.push(performance.now() - t0); } return med(a); };
  S.threads = []; const map = {};
  for (let i = 0; i < N; i++) { const t = mk("c" + i); t.msgs = [0, 1, 2, 3].map(j => ({ gid: "g" + i + "_" + j, at: Date.now() - j * 1000, from: "x", body: "b", ours: false })); if (i < N - 2) t.msgs.forEach(m => { map[m.gid] = "PO"; }); }
  S.prefs = Object.assign({}, S.prefs, { folders: ["PO"], pfold: map }); S.folders = ["OldShared"];
  const o = { N };
  o.listRows_inbox_ms = time(() => listRows());
  view = { type: "folder", folder: "PO", dept: "tp" }; o.listRows_folderPO_ms = time(() => listRows());
  view = { type: "box", dept: "tp", folder: "inbox" };
  o.myFolders_ms = time(() => myFolders());
  return o;
}, N);
console.log(JSON.stringify(r)); await browser.close();
