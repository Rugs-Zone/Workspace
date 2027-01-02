/* Phase 3 #140 (deleted folder keeps old personal moves) and #141 (unread mail looked read in a personal folder).
   Run: node server/test-phase3-folders-140-141.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const out = {}; const calls = [];
  api = async (a, p) => { calls.push([a, JSON.parse(JSON.stringify(p || {}))]); return {}; };
  S.prefs = { folders: ["PO", "Keep"], pfold: { k1: "PO", k2: "Keep" } };
  saveMyFolders(["Keep"]);
  out.afterDelete = JSON.stringify(S.prefs.pfold); out.folders = JSON.stringify(S.prefs.folders);
  out.saves = calls.filter(c => c[0] === "savePrefs").length; out.savedBoth = !!(calls[0] && calls[0][1].prefs.pfold && calls[0][1].prefs.folders);
  saveMyFolders(["Keep", "PO"]); out.afterRecreate = JSON.stringify(S.prefs.pfold);
  S.prefs = { folders: ["A"], pfold: { k: "A" } }; saveMyFolders(["B"]); out.rename = JSON.stringify(S.prefs.pfold);
  S.prefs = { folders: ["A", "B"], pfold: { k: "A" } }; saveMyFolders(["B", "A"]); out.reorder = JSON.stringify(S.prefs.pfold);
  // 141
  const dp = who(ME).dept, mk = (id, unread, n) => ({ id, dept: dp, box: mailOf(dept(dp)), folder: "inbox", unread, last: Date.now(), from: "x", email: "x@y.com", sub: "s" + id, pre: "p", owner: "", status: "new", msgs: Array.from({ length: n }, (_, i) => ({ gid: id + "g" + i, at: Date.now() - (n - i) * 1000, body: "b", from: "x", email: "x@y.com" })) });
  const t1 = mk("u1", true, 1), t2 = mk("u2", true, 2), t3 = mk("u3", false, 1);
  S.threads = [t1, t2, t3]; S.prefs = { folders: ["PO"], pfold: { u1g0: "PO", u2g0: "PO", u3g0: "PO" } };
  view = { type: "folder", folder: "PO" };
  const rows = listRows().filter(x => x._pf); const by = Object.fromEntries(rows.map(x => [x.id, x.unread]));
  out.rows = JSON.stringify(by);
  return out;
});
ck("deleting a folder removes the personal moves into it", r.afterDelete === '{"k2":"Keep"}', r.afterDelete);
ck("folder list and moves saved in ONE save", r.saves === 1 && r.savedBoth, r);
ck("a new folder of the same name starts empty", r.afterRecreate === '{"k2":"Keep"}', r.afterRecreate);
ck("rename still moves the assignments", r.rename === '{"k":"B"}', r.rename);
ck("reordering changes nothing", r.reorder === '{"k":"A"}', r.reorder);
ck("unread newest mail shows unread in the personal folder", /"u1":true/.test(r.rows), r.rows);
ck("read conversation stays read; older mail of an unread conversation is not bold", /"u3":false/.test(r.rows) && /"u2":false/.test(r.rows), r.rows);
ck("no page errors", !errs.length, errs); await browser.close(); done();
