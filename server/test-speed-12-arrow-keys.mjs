/* test-speed-12-arrow-keys.mjs - 25 Dec 2026, Codex #163: Down moves on to the next row even when two rows belong to one conversation. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), o = {};
  S.threads = []; const A = mk("a"), B = mk("b");
  A.msgs = [0, 1].map(j => ({ gid: "ga" + j, at: Date.now() - j * 1000, from: "x", body: "b", ours: false })); A.last = Date.now(); B.last = Date.now() - 100000;
  view = { type: "box", dept: "tp", folder: "inbox" }; openId = null; render(); await wait(100);
  const rows = listRows(); o.ids = rows.map(x => x.id).join(",");
  const key = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  const seq = []; for (let i = 0; i < 4; i++) { key(); await wait(60); seq.push(openId); }
  o.seq = seq.join(","); return o;
});
ck("the rows are A, A, B", /tp:a,tp:a,tp:b/.test(r.ids), r.ids);
ck("Down reaches B (not stuck on A)", /tp:b/.test(r.seq), r.seq);
ck("no page errors", !errs.length, errs); await browser.close(); done();
