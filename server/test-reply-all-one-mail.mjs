/* test-reply-all-one-mail.mjs - Reply all uses ONE mail's own To + Cc (FAKE addresses only, example.test).
   Run: node server/test-reply-all-one-mail.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const out = {}, dp = who(ME).dept, box = String(mailOf(dept(dp))).toLowerCase(), me = who(ME);
  me.perm = Object.assign({}, me.perm, { aliases: "myalias@example.test" });
  const mk = (id, buyer, msgs) => { const t = T(id, dp, "Buyer", buyer, "s " + id, "p", 1000, {}); t.box = box; t.email = buyer; t.msgs = msgs; return t };
  const msg = (from, to, cc, extra) => Object.assign({ gid: "g" + Math.random(), at: Date.now(), body: "b", from, email: from, to, cc, ours: false }, extra || {});
  const list = t => allCc(t).split(", ").filter(Boolean).sort().join(",");
  out.toOnly = list(mk("a1", "buyer1@example.test", [msg("buyer1@example.test", box, "")]));
  out.toCc = list(mk("a2", "buyer1@example.test", [msg("buyer1@example.test", box + ", pal@example.test", "cc1@example.test")]));
  const many = []; for (let i = 0; i < 12; i++) many.push(msg("old" + i + "@example.test", box + ", oldto" + i + "@example.test", "oldcc" + i + "@example.test"));
  many.push(msg("buyer1@example.test", box, "keep@example.test"));
  out.long = list(mk("a3", "buyer1@example.test", many));
  out.alias = list(mk("a4", "buyer1@example.test", [msg("buyer1@example.test", box + ", MyAlias@example.test", "cc2@example.test")]));
  out.mine = list(mk("a5", "buyer2@example.test", [msg("buyer2@example.test", box, ""), msg(box, "buyer2@example.test, other@example.test", "c2@example.test", { ours: true, by: ME })]));
  out.dups = list(mk("a6", "buyer1@example.test", [msg("buyer1@example.test", "A@Example.test, a@example.test", "A@EXAMPLE.TEST, b@example.test")]));
  // the box itself (Cc field of the real Reply-all window) and Reply / Forward stay as before
  const t7 = mk("a7", "buyer1@example.test", many); S.threads = [t7]; app = "mail"; view = { type: "box", dept: dp, folder: "inbox" }; render();
  openId = t7.id;
  compose({ t: t7, all: true }); await new Promise(r => setTimeout(r, 300));
  out.ccField = (document.querySelector("#cc") || {}).value;
  out.ccField = String(out.ccField).split(",").map(x => x.trim()).filter(Boolean).sort().join(",");
  document.querySelector("#layer").innerHTML = "";
  compose({ t: t7 }); await new Promise(r => setTimeout(r, 300));
  out.replyCc = (document.querySelector("#cc") || {}).value;
  return out;
});
ck("To only: nobody extra in Cc", r.toOnly === "", r.toOnly);
ck("To + Cc: that mail's other people, not my mailbox", r.toCc === "cc1@example.test,pal@example.test", r.toCc);
ck("long thread (13 mails): only the newest mail's own people", r.long === "keep@example.test", r.long);
ck("via a team alias: my alias and mailbox are left out", r.alias === "cc2@example.test", r.alias);
ck("a mail I sent: its own To and Cc (minus me and the To person)", r.mine === "c2@example.test,other@example.test", r.mine);
ck("duplicates in different letter case appear once", r.dups === "a@example.test,b@example.test", r.dups);
ck("the real Reply-all window shows the same list", r.ccField === "keep@example.test", r.ccField);
ck("plain Reply still has no Cc", r.replyCc === "" || r.replyCc == null, r.replyCc);
ck("no page errors", !errs.length, errs); await browser.close(); done();
