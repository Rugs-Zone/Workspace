// 30 Dec 2026, speed item 8: the Contacts filter and the Switch-ID filter redraw once, shortly after the last key (was: on every key).
// node server/mailapp-b64.js decode && node server/patch-filter-debounce.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = process.argv[2] || "2026-12-30-2"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__fdebounce")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("document.addEventListener('input',e=>{if(e.target.id==='ctq'||e.target.id==='ctc'){ctQ=$('#ctq').value;ctC=$('#ctc').value;const l=$('#ctl');if(l)l.innerHTML=contactRows()}});",
    "document.addEventListener('input',e=>{if(e.target.id==='ctq'||e.target.id==='ctc'){ctQ=$('#ctq').value;ctC=$('#ctc').value;/* __fdebounce 30 Dec 2026: one redraw, 120 ms after the last key */clearTimeout(window.__ctT);window.__ctT=setTimeout(()=>{const l=$('#ctl');if(l)l.innerHTML=contactRows()},120)}});");
rep("document.addEventListener('input',e=>{if(e.target.id!=='swQ')return;const q=e.target.value.trim().toLowerCase();document.querySelectorAll('[data-swn]').forEach(r=>r.style.display=!q||r.dataset.swn.includes(q)?'':'none')});",
    "document.addEventListener('input',e=>{if(e.target.id!=='swQ')return;const el=e.target;clearTimeout(window.__swT);window.__swT=setTimeout(()=>{const q=el.value.trim().toLowerCase();document.querySelectorAll('[data-swn]').forEach(r=>r.style.display=!q||r.dataset.swn.includes(q)?'':'none')},120)});");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
