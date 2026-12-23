/* test-search-folder-15.mjs - 23 Dec 2026, bug 15: search must find the mails in my own folders, and in a folder must not
   show mails that do not match. Run: node server/test-search-folder-15.mjs [other-app.html] */
import { boot, ck, done, ROOT } from "./app-harness.mjs"; import fs from "node:fs"; import path from "node:path";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  mk("a", {}, ["turner sample"]); mk("b", {}, ["other order"]); mk("c", {}, ["turner invoice"]); mk("d", { folder: "Anand" }, ["shared folder turner"]);
  S.prefs = { folders: ["Anand"], pfold: { ga0: "Anand", gb0: "Anand" } };
  const run = (q, v, scope) => { view = v; $("#q").value = q; if (typeof u14setScope === "function") u14setScope(scope || "all"); return listRows().map(t => t.id.slice(3)).sort().join(""); };
  const inbox = { type: "box", dept: "tp", folder: "inbox" }, F = { type: "folder", folder: "Anand" };
  return { inFolder: run("in:Anand", inbox), inWords: run("turner in:anand", inbox), here: run("turner", F, "folder"), everywhere: run("turner", F, "all"), none: run("zzz", F, "folder"), plain: run("", F) };
});
ck("'in:Anand' finds my folder mails and the shared ones", r.inFolder === "abd", r.inFolder);
ck("words + in: folder", r.inWords === "ad", r.inWords);
ck("'This folder' search shows only the matching folder mails", r.here === "ad", r.here);
ck("'All mailboxes' search from a folder shows only matching mails", r.everywhere === "acd", r.everywhere);
ck("a search that matches nothing shows nothing", r.none === "", r.none);
ck("without a search the folder shows all its mails", r.plain === "abd", r.plain);
ck("no page errors", !errs.length, errs); await browser.close();
/* the server half: the real search function with a stand-in database */
export async function sqlFor(f, mine) {
  const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(ROOT, "server/local-server/rugs-mail-list.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
  const body = src.slice(src.indexOf("const RZ_T_COLS"), src.indexOf("// __rzfind:end"));
  let seen; const pool = { connect: async () => ({ release() {}, query: async (sql, vals) => { if (/^set /.test(sql)) return {}; seen = { sql, vals }; return { rows: [{ j: {} }] }; } }) };
  await new Function("pool", body + "return rzFind;")(pool)(["b@x.com"], ["turner"], 200, true, null, f, 0, mine);
  return seen;
}
{ const { sql, vals } = await sqlFor({ in: "anand" }, ["g1", "g2"]);
  const parts = sql.split(" union ");
  ck("server: 'in:' compares the folder name without capital letters", /lower\(\w+\.folder\) = \$/.test(sql), sql.slice(0, 200));
  ck("server: every search branch is limited to the folder", parts.length === 3 && parts.every(p => /lower\(\w+\.folder\)/.test(p)), parts.length);
  ck("server: my own folder mails are included", vals.some(v => Array.isArray(v) && v.join() === "g1,g2")); }
done();
