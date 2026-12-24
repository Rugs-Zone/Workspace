/* test-folder-updated-66.mjs - 24 Dec 2026, bug 66: "Folder updated" only when the folder really was updated. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), said = []; window.toast = m => said.push(String(m));
  window.__liveReady = true; polling = false; syncing = false;
  const press = async () => { said.length = 0; for (let i = 0; i < 40 && polling; i++) await wait(100); rzSendReceive(); document.querySelector('[data-sr="upd"]').click(); await wait(1500); return said.filter(x => /updat|checking/i.test(x)).join(" | "); };
  const good = await press();
  const f = window.fetch; window.fetch = () => Promise.reject(new TypeError("Failed to fetch")); const bad = await press(); window.fetch = f;
  polling = true; said.length = 0; rzSendReceive(); document.querySelector('[data-sr="upd"]').click(); await wait(500); const busy = said.filter(x => /updat|checking/i.test(x)).join(" | "); polling = false;
  return { good, bad, busy };
});
ck("a good update says so", r.good === "Folder updated", r);
ck("a failed one does not say updated", /Could not update/.test(r.bad) && !/Folder updated/.test(r.bad), r);
ck("while a check is already running it says that", /Still checking/.test(r.busy), r);
ck("no page errors", !errs.filter(e => !/No internet connection/.test(String(e))).length, errs); await browser.close(); done();
