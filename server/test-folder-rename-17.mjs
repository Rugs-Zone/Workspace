/* test-folder-rename-17.mjs - 23 Dec 2026, bug 17: renaming a folder that has subfolders must keep my moved mails and my
   rules pointing at the new names, saved together. Run: node server/test-folder-rename-17.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms));
  mk("a"); mk("b"); mk("c");
  const set = () => { S.prefs = { folders: ["Buyers", "Buyers / Anand", "Other"], pfold: { ga0: "Buyers", gb0: "Buyers / Anand", gc0: "Other" }, [MR_KEY]: [{ name: "r1", by: "jatin", c: { from: "x" }, a: { move: "Buyers / Anand" } }, { name: "r2", by: "jatin", c: { from: "y" }, a: { move: "Other" } }] }; window.__calls.length = 0; };
  const state = async () => { await wait(700); const saves = window.__calls.filter(x => x.action === "savePrefs").map(x => x.prefs);
    return { folders: S.prefs.folders.join("|"), pfold: Object.values(S.prefs.pfold).join("|"), rules: (S.prefs[MR_KEY] || []).map(x => x.a.move).join("|"), together: saves.some(p => p.folders && p.pfold) , saved: JSON.stringify(saves) }; };
  set(); const real = window.ask; window.ask = (t, l, cb) => cb("Customers");
  view = { type: "folder", folder: "Buyers" };
  saveMyFolders(myFolders().map(x => x === "Buyers" ? "Customers" : x === "Buyers / Anand" ? "Customers / Anand" : x));
  const renamed = await state();
  set(); saveMyFolders(["Other", "Buyers", "Buyers / Anand"]); const moved = await state();
  set(); saveMyFolders(["Buyers", "Buyers / Anand", "Other", "New"]); const added = await state();
  window.ask = real; return { renamed, moved, added };
});
const x = r.renamed;
ck("the folder list is renamed", x.folders === "Customers|Customers / Anand|Other", x.folders);
ck("moved mails follow the new names, also in subfolders", x.pfold === "Customers|Customers / Anand|Other", x.pfold);
ck("my rules follow the new names", x.rules === "Customers / Anand|Other", x.rules);
ck("folders and mail assignments are saved in the same save", x.together, x.saved);
ck("re-ordering folders changes no assignment", r.moved.pfold === "Buyers|Buyers / Anand|Other" && r.moved.rules === "Buyers / Anand|Other", r.moved);
ck("adding a folder changes no assignment", r.added.pfold === "Buyers|Buyers / Anand|Other", r.added);
ck("no page errors", !errs.length, errs); await browser.close(); done();
