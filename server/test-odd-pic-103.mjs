/* test-odd-pic-103.mjs - 24 Dec 2026, bug 103: one odd picture name must not stop an attached mail from opening. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const eml = ['From: a@b.com', 'Subject: hi', 'MIME-Version: 1.0', 'Content-Type: multipart/related; boundary=X', '', '--X', 'Content-Type: text/html', '',
    '<p>Hello</p><img src="cid:100%.png"><img src="cid:good%40x">', '--X', 'Content-Type: image/png', 'Content-ID: <good@x>', 'Content-Transfer-Encoding: base64', '', 'aGVsbG8=', '--X', 'Content-Type: image/png', 'Content-ID: <100%.png>', 'Content-Transfer-Encoding: base64', '', 'aGVsbG8=', '--X--', ''].join("\r\n");
  try { const p = emlParse(new TextEncoder().encode(eml)); return { sub: p.subject, pics: (p.html.match(/data:image\/png/g) || []).length, text: /Hello/.test(p.html) }; } catch (e) { return { err: e.message }; }
});
ck("the attached mail opens", r.sub === "hi" && r.text, r);
ck("both pictures show, the odd one too", r.pics === 2, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
