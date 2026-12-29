/* test-filter-debounce.mjs - 30 Dec 2026, speed item 8. The Contacts filter and the Switch-ID filter redrew their whole list on EVERY key.
   They must wait a moment after the last key (one redraw), show exactly the same result, and never lose the last typed letters.
   Run: node server/test-filter-debounce.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), o = {}, typ = (el, s) => { for (let i = 1; i <= s.length; i++) { el.value = s.slice(0, i); el.dispatchEvent(new Event("input", { bubbles: true })); } };
  /* Contacts filter */
  document.body.insertAdjacentHTML("beforeend", '<div id="tstc"><input id="ctq"><input id="ctc"><div id="ctl"></div></div>');
  let calls = 0; const orig = window.contactRows; window.contactRows = function () { calls++; return "<i>" + ctQ + "|" + ctC + "</i>"; };
  typ(document.getElementById("ctq"), "anil"); document.getElementById("ctc").value = "india"; document.getElementById("ctc").dispatchEvent(new Event("input", { bubbles: true }));
  o.ctCallsRightAway = calls; await wait(500);
  o.ctCalls = calls; o.ctHtml = document.getElementById("ctl").innerHTML; o.ctVars = [ctQ, ctC];
  window.contactRows = orig; document.getElementById("tstc").remove();
  /* Switch-ID filter */
  document.body.insertAdjacentHTML("beforeend", '<div id="tsts"><input id="swQ">' + Array.from({ length: 300 }, (_, i) => '<div data-swn="' + (i % 3 ? "name" + i : "anil kumar " + i) + '">r' + i + "</div>").join("") + "</div>");
  const rows = [...document.querySelectorAll("#tsts [data-swn]")]; let muts = 0; const mo = new MutationObserver(l => { muts += l.length; }); mo.observe(document.getElementById("tsts"), { attributes: true, subtree: true });
  typ(document.getElementById("swQ"), "anil"); await wait(20); o.swMutsRightAway = muts; await wait(500);
  o.swMuts = muts; o.swShown = rows.filter(x => x.style.display !== "none").length; o.swWrong = rows.filter(x => (x.style.display !== "none") !== x.dataset.swn.includes("anil")).length;
  typ(document.getElementById("swQ"), ""); document.getElementById("swQ").value = ""; document.getElementById("swQ").dispatchEvent(new Event("input", { bubbles: true })); await wait(500);
  o.swAllBack = rows.every(x => x.style.display !== "none"); mo.disconnect(); document.getElementById("tsts").remove();
  return o;
});
ck("Contacts filter: typing 4 letters and a company makes ONE redraw, not 5", r.ctCalls === 1, r.ctCalls);
ck("Contacts filter: the redraw waits for the last key (none at once)", r.ctCallsRightAway === 0, r.ctCallsRightAway);
ck("Contacts filter: the list shows the last typed values", r.ctHtml === "<i>anil|india</i>" && r.ctVars[0] === "anil" && r.ctVars[1] === "india", [r.ctHtml, r.ctVars]);
ck("Switch-ID filter: nothing is redrawn at once", r.swMutsRightAway === 0, r.swMutsRightAway);
ck("Switch-ID filter: rows are changed once, not once per letter (<= 300 changes for 4 letters)", r.swMuts > 0 && r.swMuts <= 300, r.swMuts);
ck("Switch-ID filter: exactly the matching 100 rows are shown, none wrong", r.swShown === 100 && r.swWrong === 0, [r.swShown, r.swWrong]);
ck("Switch-ID filter: clearing the box shows everybody again", r.swAllBack, 0);
ck("no page errors", !errs.length, errs); await browser.close(); done();
