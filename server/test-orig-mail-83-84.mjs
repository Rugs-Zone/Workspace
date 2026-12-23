/* test-orig-mail-83-84.mjs - 24 Dec 2026. Bug 83: Forward as attachment must attach the ORIGINAL mail (tables, pictures,
   text, files). Bug 84: "Save this mail as a file" must include its files. Real built app and server code. */
import { boot, ck, done, ROOT } from "./app-harness.mjs"; import fs from "node:fs"; import path from "node:path";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), $q = s => document.querySelector(s), o = {};
  const ORIG = "From: buyer\r\nSubject: PO\r\n\r\nORIGINAL with --boundary attachment price.xlsx";
  window.__reply.rawMail = () => ({ raw: btoa(ORIG).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") });
  const t = mk("a", {}, ["first mail", "second mail"]); t.msgs.forEach(m => m.atts = [{ name: "price.xlsx", size: 10 }]);
  const attached = async () => { const i = $q("#layer #cat"), f = i && ((i._olk && i._olk[0]) || (i.files && i.files[0])); return f ? await f.text() : ""; };
  window.__calls.length = 0; fwdAsAtt(t); await wait(900); o.fwd = await attached(); o.asked = window.__calls.filter(c => c.action === "rawMail").map(c => c.gmailId + " " + c.mailbox).join(); $q("#layer").innerHTML = "";
  window.__calls.length = 0; fwdAsAtt(t, t.msgs[0]); await wait(900); o.asked1 = window.__calls.filter(c => c.action === "rawMail").map(c => c.gmailId).join(); $q("#layer").innerHTML = "";
  let saved = null; const cu = URL.createObjectURL; URL.createObjectURL = b => { saved = b; return cu.call(URL, b); }; HTMLAnchorElement.prototype.click = function () {};
  openId = t.id; render(); await wait(200);
  const save = async () => { saved = null; const more = [...document.querySelectorAll("[data-olkmore]")].pop(); if (!more) return "no menu button"; more.click(); await wait(200); const b = $q('.cmenu [data-cm="savemail"]'); if (!b) return "no menu item"; b.click(); await wait(900); return saved ? await saved.text() : ""; };
  o.save = await save();
  window.__reply.rawMail = () => ({ error: "Gmail is busy" });
  o.saveFail = await save();
  fwdAsAtt(t); await wait(900); o.fwdFail = await attached(); $q("#layer").innerHTML = "";
  t.msgs.forEach(m => m.atts = []); fwdAsAtt(t); await wait(900); o.plain = await attached();
  return o;
});
ck("83: the original mail is what gets attached", r.fwd.includes("ORIGINAL with"), r.fwd.slice(0, 90));
ck("83: it asks for the right mail", r.asked === "ga1 teampulse@rugscreation.com" && r.asked1 === "ga0", [r.asked, r.asked1]);
ck("84: the saved file is the original, with its files", r.save.includes("ORIGINAL with"), r.save.slice(0, 90));
ck("if it cannot be fetched, a mail with files is NOT saved without them", r.saveFail === "", r.saveFail.slice(0, 90));
ck("... and not attached without them", r.fwdFail === "", r.fwdFail.slice(0, 90));
ck("a mail without files still works when Gmail is busy", /Subject:/.test(r.plain) && !r.plain.includes("ORIGINAL"), r.plain.slice(0, 90));
ck("no page errors", !errs.length, errs); await browser.close();
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(ROOT, "server/local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const a = src.indexOf('    case "rawMail": {'), z = src.indexOf('    case "inlineImg": {');
ck("server: there is an action for the original mail", a > 0 && z > a);
if (a > 0 && z > a) {
  const asked = [], run = (p, allow) => new Function("p", "u", "needBox", "gToken", "READ", "gmail", "E", "return (async()=>{switch('rawMail'){\n" + src.slice(a, z) + "\n}})()")(p, {}, async (u, box, lvl) => { asked.push(box + " " + lvl); if (!allow) throw new Error("no access"); }, async () => "tok", "r", async (t, q) => ({ raw: "QUJD", q }), Error).then(x => x, e => e.message);
  let got = await run({ mailbox: "m@x", gmailId: "abc123" }, true); ck("server: returns the original", got.raw === "QUJD", got);
  got = await run({ mailbox: "m@x", gmailId: "abc123" }, false); ck("server: refused without access to that mailbox", got === "no access" && asked[1] === "m@x view", got);
  got = await run({ mailbox: "m@x", gmailId: "../x?y" }, true); ck("server: a strange mail ID is refused", /Which mail/.test(got), got);
}
done();
