/* perf-speed-mem.mjs - 25 Dec 2026: cost of the two 20-second memory guards on a MOCK mailbox (Codex #133). */
import { boot } from "./app-harness.mjs";
const N = +(process.argv[3] || 1500);
const { browser, page } = await boot(process.argv[2]);
const r = await page.evaluate((N) => {
  S.threads = [];
  for (let i = 0; i < N; i++) { const t = mk("c" + i); t.msgs = [0, 1, 2, 3].map(j => ({ gid: "g" + i + "_" + j, at: Date.now() - j * 1000, from: "x", body: "hello ".repeat(20), ours: false })); }
  let calls = 0; const lb = loadedBytes; window.loadedBytes = function (t) { calls++; return lb(t); };
  const med = fn => { const a = []; for (let i = 0; i < 7; i++) { const t0 = performance.now(); fn(); a.push(performance.now() - t0); } a.sort((x, y) => x - y); return +a[3].toFixed(2); };
  const o = { N };
  calls = 0; o.guard410_ms = med(() => window.__memGuard(true)); o.loadedBytes_calls_per_run = Math.round(calls / 7);
  o.sweep_ms = med(() => memSweep(true));
  return o;
}, N);
console.log(JSON.stringify(r)); await browser.close();
