/* test-offline-67.mjs - bug 67: Work offline must stop every mail download. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const names = ["list", "more", "find", "thread", "sync", "attachment", "img", "inlineImg"], out = {};
  const go = async () => { const got = {}; for (const a of names) { const n = window.__calls.length; try { await api(a, {}); } catch (e) {} got[a] = window.__calls.length - n; } return got; };
  document.body.classList.add("rz-offline");
  out.off = await go(); let n = window.__calls.length; await poll(); out.poll = window.__calls.length - n;
  out.why = await api("thread", {}).then(() => "", e => e.message);
  n = window.__calls.length; await api("savePrefs", { prefs: {} }).catch(() => {}); out.save = window.__calls.length - n;
  document.body.classList.remove("rz-offline"); out.on = await go(); return out;
});
ck("offline: no list, search, mail, file or picture is fetched", Object.values(r.off).every(v => v === 0), r.off);
ck("offline: the timer check does nothing", r.poll === 0, r.poll);
ck("offline: the reason is said", /offline/i.test(r.why), r.why);
ck("offline: saving my own change still goes", r.save === 1, r.save);
ck("online again: everything is fetched", Object.values(r.on).every(v => v >= 1), r.on);
ck("no page errors", !errs.length, errs); await browser.close(); done();
