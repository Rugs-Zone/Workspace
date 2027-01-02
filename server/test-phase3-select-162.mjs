/* Phase 3 #162: ticking ONE mail of a conversation shown as several rows must tick only that row.
   Run: node server/test-phase3-select-162.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const dp = who(ME).dept, now = Date.now();
  const t = T("s1", dp, "x", "x@y.com", "two mails", "p", 1000, {}); t.box = mailOf(dept(dp));
  t.msgs = [0, 1].map(i => ({ gid: "s1g" + i, at: now - (2 - i) * 1000, body: "b" + i, from: "x", email: "x@y.com", ours: false }));
  S.threads = [t]; S.prefs = { folders: ["PO"], pfold: { s1g0: "PO", s1g1: "PO" } };
  app = "mail"; view = { type: "folder", folder: "PO" }; SEL.clear(); render();
  const boxes = () => [...document.querySelectorAll(".list [data-msel]")];
  const out = { rows: boxes().length };
  const second = boxes().find(c => { const r = c.closest("[data-mi]"); return r && r.dataset.mi === "1" });
  if (!second) { out.noSecond = true; return out; }
  second.click(); await new Promise(r => setTimeout(r, 200));
  out.after = boxes().map(c => { const r = c.closest("[data-mi]"); return (r ? r.dataset.mi : "?") + ":" + c.checked }).join(",");
  return out;
});
ck("the conversation shows as two rows", r.rows === 2 && !r.noSecond, r);
ck("only the ticked mail is ticked", r.after === "0:false,1:true" || r.after === "1:true,0:false", r.after);
ck("no page errors", !errs.length, errs); await browser.close(); done();
