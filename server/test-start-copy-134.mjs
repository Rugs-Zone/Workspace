/* test-start-copy-134.mjs - 31 Dec 2026, Codex #134: the startup copy must not keep full HTML of every mail,
   but must keep pending/failed/unsaved mail whole. Run: node server/test-start-copy-134.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const html = "<p>" + "H".repeat(90000) + "</p>", long = "T".repeat(24000);
  const box = (typeof DEPTS !== "undefined" && DEPTS[0] && mailOf(DEPTS[0])) || "a@x.com";
  const mk = (id, extra) => ({ id, box, last: Date.now(), sub: id, msgs: [Object.assign({ gid: id + "g", body: long, html, raw: "R".repeat(500), full: true }, extra || {})], full: true });
  S.threads = [mk("t1"), mk("t2", { failed: true }), mk("t3", { sending: true })];
  let saved = null; mdbPut = async (k, v) => { saved = v; };
  window.__iOwnerFix && 0; ME = ME || "u1"; _iOwner = ME; lastList = Date.now(); _iBusy = false;
  await idbSave();
  if (!saved) return { none: true };
  const by = Object.fromEntries(saved.t.map(x => [x.id, x.msgs[0]]));
  return { plainHtml: !!by.t1.html, plainBody: by.t1.body.length, plainFull: by.t1.full, failedHtml: !!by.t2.html, failedBody: by.t2.body.length, sendingHtml: !!by.t3.html, sendingBody: by.t3.body.length };
});
ck("the copy was written", !r.none, r);
ck("ordinary mail: no HTML in the startup copy", r.plainHtml === false, r);
ck("ordinary mail: 4000-character preview, marked to load on open", r.plainBody === 4000 && r.plainFull === false, r);
ck("failed reply is kept whole (HTML and text)", r.failedHtml === true && r.failedBody === 24000, r);
ck("sending mail is kept whole", r.sendingHtml === true && r.sendingBody === 24000, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
