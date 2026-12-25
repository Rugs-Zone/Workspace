/* test-speed-6-folder-set.mjs - 25 Dec 2026, Codex #130: same rows as before, much faster. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  S.threads = []; const map = {};
  for (let i = 0; i < 600; i++) { const t = mk("c" + i); t.msgs = [0, 1].map(j => ({ gid: "g" + i + "_" + j, at: Date.now() - j * 1000, from: "x", body: "b", ours: false })); if (i < 598) t.msgs.forEach(m => { map[m.gid] = "PO"; }); }
  S.prefs = Object.assign({}, S.prefs, { folders: ["PO"], pfold: map }); S.folders = ["OldShared"];
  const o = {}; view = { type: "box", dept: "tp", folder: "inbox" };
  const t0 = performance.now(); o.inbox = [...new Set(listRows().map(x => x.id))].sort().join(","); o.ms = performance.now() - t0;
  /* delete the folder: the mail must come back to the Inbox rows (folder list is rebuilt for the next pass) */
  S.prefs = Object.assign({}, S.prefs, { folders: [] }); o.afterDelete = listRows().length;
  S.prefs = Object.assign({}, S.prefs, { folders: ["PO"] });
  view = { type: "folder", folder: "PO", dept: "tp" }; o.po = listRows().filter(x => x._pf).length;
  return o;
});
ck("Inbox shows only the 2 mails that are not filed", r.inbox === "tp:c598,tp:c599", r.inbox);
ck("if the folder is gone its mail is back in the Inbox (cache is not stale)", r.afterDelete === 1200, r.afterDelete);
ck("my folder shows the 1196 filed mails", r.po === 1196, r.po);
ck("no page errors", !errs.length, errs); await browser.close(); done();
