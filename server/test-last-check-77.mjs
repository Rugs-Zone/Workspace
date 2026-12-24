/* test-last-check-77.mjs - 24 Dec 2026, bug 77: every good mail check updates "last checked" and drops the slow warning. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)); window.__liveReady = true;
  const run = async () => { for (let i = 0; i < 40 && (polling || syncing); i++) await wait(100); polling = false; syncing = false; S.lastSync = 1000; rzSlowBar("The server is slow"); const ok = await poll(); return { ok, fresh: Date.now() - S.lastSync < 5000, slow: window.RZ_SLOW }; };
  const good = await run(); const f = window.fetch; window.fetch = () => Promise.reject(new TypeError("Failed to fetch")); const bad = await run(); window.fetch = f;
  return { good, bad };
});
ck("a good check updates the last-checked time", r.good.fresh, r.good);
ck("and removes the slow warning", r.good.slow === "", r.good);
ck("a failed check changes neither", !r.bad.fresh && r.bad.slow !== "", r.bad);
ck("no page errors", !errs.filter(e => !/No internet connection/.test(String(e))).length, errs); await browser.close(); done();
