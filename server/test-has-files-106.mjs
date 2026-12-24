/* Bug #106: "Has attachments" must not show mails without files (node server/test-has-files-106.mjs [app file]). */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const t = mk("a", {}, ["with file", "no file"]); t.msgs[0].atts = [{ name: "PO.pdf", size: 9 }];
  const one = (i) => { const p = Object.create(t); p._one = true; p._mi = i; p.att = t.msgs[i].atts.length ? "1" : ""; return p; };
  return { with: hasAtt(one(0)), without: hasAtt(one(1)), whole: hasAtt(t), sw: qMatch(one(1), parseQ("has:attachment")), sy: qMatch(one(0), parseQ("has:attachment")) };
});
ck("the mail with a file shows", r.with === true, r);
ck("the mail without a file does not", r.without === false, r);
ck("a whole conversation with a file still shows", r.whole === true, r);
ck("search has:attachment does the same", !r.sw && !!r.sy, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
