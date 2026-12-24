/* test-open-drive-110.mjs - 24 Dec 2026, bug 110: "Open in Drive" must open the Drive link. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const opened = [], shown = []; window.open = u => { opened.push(u); }; previewAtt = (b, g, n) => shown.push(n);
  const b = document.createElement("button"); document.body.appendChild(b);
  const press = a => { opened.length = 0; shown.length = 0; attMenu(b, a); const x = document.querySelector('.olkpop [data-k="open"]'), label = x.textContent; x.click(); return { label, opened: opened.join(), shown: shown.join() }; };
  return { both: press({ name: "a.pdf", link: "https://drive.google.com/x", gid: "g1", box: "m" }), local: press({ name: "b.pdf", gid: "g1", box: "m" }),
    drive: press({ name: "c.pdf", link: "https://drive.google.com/y" }), eml: press({ name: "d.eml", link: "https://drive.google.com/z", gid: "g1", box: "m" }) };
});
ck("'Open in Drive' opens the Drive link", /in Drive/.test(r.both.label) && r.both.opened === "https://drive.google.com/x" && !r.both.shown, r.both);
ck("a file without a link previews as before", !/Drive/.test(r.local.label) && r.local.shown === "b.pdf", r.local);
ck("a link-only file still opens in Drive", r.drive.opened === "https://drive.google.com/y", r.drive);
ck("a mail file previews here and is not called Drive", !/Drive/.test(r.eml.label) && r.eml.shown === "d.eml" && !r.eml.opened, r.eml);
ck("no page errors", !errs.length, errs); await browser.close(); done();
