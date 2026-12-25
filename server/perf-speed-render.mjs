/* perf-speed-render.mjs - 25 Dec 2026: full click-to-paint cost on a MOCK mailbox (Codex #132, #162-163). Run: node server/perf-speed-render.mjs [app.html] [N] */
import { boot } from "./app-harness.mjs";
const N = +(process.argv[3] || 1500);
const { browser, page } = await boot(process.argv[2]);
const r = await page.evaluate(async (N) => {
  S.threads = [];
  for (let i = 0; i < N; i++) { const t = mk("c" + i); t.msgs = [0, 1, 2, 3].map(j => ({ gid: "g" + i + "_" + j, at: Date.now() - (i * 10 + j) * 1000, from: "Buyer " + i, body: "hello ".repeat(30), ours: false })); t.last = Date.now() - i * 10000; }
  view = { type: "box", dept: "tp", folder: "inbox" };
  const frame = () => new Promise(z => requestAnimationFrame(() => setTimeout(z, 0)));
  const med = a => { a = a.slice().sort((x, y) => x - y); return +a[a.length >> 1].toFixed(1); };
  const o = { N }, a = [];
  for (let i = 0; i < 5; i++) { const t0 = performance.now(); render(); a.push(performance.now() - t0); await frame(); }
  o.render_sync_ms = med(a);
  const c = []; for (let i = 0; i < 30; i++) { const id = S.threads[i * 3].id; const t0 = performance.now(); open(id); await frame(); c.push(performance.now() - t0); }
  o.open30_median_ms = med(c); o.open30_worst_ms = +Math.max(...c).toFixed(1);
  return o;
}, N);
console.log(JSON.stringify(r)); await browser.close();
