/* Part 1(b): the small local save waits while the person works (max 3 s), then saves; close still saves at once. Fake data only. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const sleep = ms => new Promise(x => setTimeout(x, ms)), out = {};
  const wrote = () => { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } };
  S.ui = Object.assign({}, S.ui, { zz: "one" }); save();
  // person keeps pressing keys every 200 ms for 2 s: nothing written yet
  let t0 = Date.now(); while (Date.now() - t0 < 2000) { document.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true })); window.__rzLastIn = Date.now(); await sleep(200); }
  out.during = wrote().includes('"zz":"one"');
  await sleep(1800); // keys stopped: saved by now
  out.after = wrote().includes('"zz":"one"');
  // hard cap: nonstop input still saves within ~3.5 s
  S.ui = Object.assign({}, S.ui, { zz: "two" }); save(); t0 = Date.now();
  while (Date.now() - t0 < 4000) { window.__rzLastIn = Date.now(); await sleep(100); }
  out.cap = wrote().includes('"zz":"two"');
  // close path
  S.ui = Object.assign({}, S.ui, { zz: "three" }); save(); window.__rzLastIn = Date.now(); window.dispatchEvent(new Event("pagehide"));
  out.close = wrote().includes('"zz":"three"');
  return out;
});
ck("nothing written while keys are being pressed", r.during === false);
ck("written after the person stops", r.after === true);
ck("nonstop input still saves (3 s cap)", r.cap === true);
ck("closing the page saves at once", r.close === true);
await browser.close(); done();
