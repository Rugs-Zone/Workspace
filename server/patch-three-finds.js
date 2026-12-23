// 23 Dec 2026, three faults found while sorting the failing tests:
// rule O4 was never drawn on Admin -> Mail rules (its group was not in the list); a finished mail had no "Done" label in
// search results (the rule that hides Done chips on read rows took it too); the "..." menu could run off the bottom of the
// screen, because items are added after it has been placed.
// node server/mailapp-b64.js decode && node server/patch-three-finds.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-4"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__cmfit")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("'Ownership', 'Roles', 'Things that hide mail'", "'Ownership', 'Roles', 'Who sees what', 'Things that hide mail'");
rep('h=h.replace(/<span class="tag[^"]*"[^>]*>\\s*(?:✓\\s*)?(?:Done|Auto)\\s*<\\/span>/g,\'\')', 'h=h.replace(/<span class="tag(?! sfold)[^"]*"[^>]*>\\s*(?:✓\\s*)?(?:Done|Auto)\\s*<\\/span>/g,\'\')');
const z = s.lastIndexOf("</scr" + "ipt>") + 9; if (z < 9) throw new Error("no script end");   /* not </body>: the print window has one inside a string */
s = s.slice(0, z) + `<script>/* __cmfit 23 Dec 2026: keep the right-click / "..." menu on the screen, however many items are added to it later */
(function(){try{const _cmFit=cmOpen;cmOpen=function(){const r=_cmFit.apply(this,arguments);try{const m=document.querySelector('.cmenu');if(m){
 const fit=()=>{if(!m.isConnected)return;const H=m.offsetHeight,top=Math.max(4,Math.min(parseFloat(m.style.top)||4,innerHeight-H-4));m.style.top=top+'px';
  if(H>innerHeight-8){m.style.maxHeight=(innerHeight-8)+'px';m.style.overflowY='auto'}};
 fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(m)}}catch(e){logErr(e)}return r}}catch(e){logErr(e)}})();</script>
` + s.slice(z);
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
