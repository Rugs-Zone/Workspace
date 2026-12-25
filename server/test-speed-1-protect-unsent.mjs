/* test-speed-1-protect-unsent.mjs - 25 Dec 2026, Codex #129: memory cleanup must not shorten failed/sending/unsaved mail.
   Run: node server/test-speed-1-protect-unsent.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const long = "A".repeat(2004), html = "<p>" + "B".repeat(3000) + "</p>";
  const mk = (id, extra) => ({ id, msgs: [Object.assign({ gid: id + "g", body: long, html, raw: "R".repeat(500), trail: "<q>old</q>", full: true }, extra || {})], full: true });
  const failed = mk("tf", { failed: true }), sending = mk("ts", { sending: true }), local = mk("tl", { _local: true }), plain = mk("tp");
  const out = {};
  [failed, sending, local, plain].forEach(t => stripLoaded(t));
  out.failedBody = failed.msgs[0].body.length; out.failedHtml = !!failed.msgs[0].html; out.failedTrail = !!failed.msgs[0].trail;
  out.sendingBody = sending.msgs[0].body.length; out.localBody = local.msgs[0].body.length;
  out.plainBody = plain.msgs[0].body.length; out.plainHtml = !!plain.msgs[0].html;
  return out;
});
ck("failed reply keeps all 2004 characters", r.failedBody === 2004, r.failedBody);
ck("failed reply keeps html and quoted trail", r.failedHtml && r.failedTrail, r);
ck("sending mail untouched", r.sendingBody === 2004, r.sendingBody);
ck("unsaved local mail untouched", r.localBody === 2004, r.localBody);
ck("ordinary read mail is still trimmed (memory rule kept)", r.plainBody === 1500 && !r.plainHtml, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
