/* test-bulk-move-19.mjs - 23 Dec 2026, bug 19: moving many mails must redraw once (not once per mail), and old folder
   moves must not be thrown away after 6000. Run: node server/test-bulk-move-19.mjs [other-app.html] */
import { boot, ck, done, ROOT } from "./app-harness.mjs"; import fs from "node:fs"; import path from "node:path";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), o = {};
  for (let i = 0; i < 60; i++) mk("k" + i);
  const old = {}; for (let i = 0; i < 6000; i++) old["old" + i] = "Anand";
  S.prefs = { folders: ["Anand"], pfold: Object.assign({}, old) };
  let renders = 0; const _r = render; render = function () { renders++; return _r.apply(this, arguments); };
  window.__calls.length = 0; SEL.clear(); S.threads.forEach(t => SEL.add(t.id)); bulkMove("Anand"); o.renders = renders;
  await wait(800); const m = S.prefs.pfold; o.total = Object.keys(m).length; o.firstOld = m.old0; o.moved = S.threads.filter(t => m["g" + t.gid + "0"] === "Anand").length;
  o.saves = window.__calls.filter(x => x.action === "savePrefs").length;
  renders = 0; const undo = [...document.querySelectorAll("button")].find(b => /undo/i.test(b.textContent)); if (undo) undo.click(); o.undoRenders = renders; o.afterUndo = Object.keys(S.prefs.pfold).length;
  return o;
});
ck("moving 60 mails redraws once or twice, not 60 times", r.renders <= 2, r.renders);
ck("all 60 are moved", r.moved === 60, r.moved);
ck("no older folder move is dropped", r.total === 6060 && r.firstOld === "Anand", [r.total, r.firstOld]);
ck("one save for the whole move", r.saves === 1, r.saves);
ck("Undo puts all 60 back with one redraw or two", r.afterUndo === 6000 && r.undoRenders <= 2, [r.afterUndo, r.undoRenders]);
ck("no page errors", !errs.length, errs); await browser.close();
const src = fs.readFileSync(path.join(ROOT, "server/local-server/rugs-mail.bundle.mjs"), "utf8");
const lim = Number((src.match(/JSON\.stringify\(prefs\)\.length > (\d+)/) || [])[1]);
ck("the server accepts at least 30,000 moved mails", lim >= 1000000, lim);
done();
