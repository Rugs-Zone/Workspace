// 24 Dec 2026, bug 107: the Files page stopped at 300 results without saying so.
// node server/mailapp-b64.js decode && node server/patch-files-more-107.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-12"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__files107")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 60)); s = s.replace(a, () => b); };
rep("let fq='';\nfunction filesList(){".replace("\n", s.includes("let fq='';\r\n") ? "\r\n" : "\n"),
  "let fq='',fLim=300,fLimQ='';/* __files107: 300 at a time, with the total */\ndocument.addEventListener('click',e=>{if(!e.target.closest('[data-fmore]'))return;fLim+=300;const l=document.querySelector('#flist');if(l)l.innerHTML=filesList()});\nfunction filesList(){");
rep("rows=(q?all.filter(f=>[f.name,f.t.from,f.t.email,f.t.sub,dept(f.t.dept).name].join(' ').toLowerCase().includes(q)):all).slice(0,300);",
  "hits=q?all.filter(f=>[f.name,f.t.from,f.t.email,f.t.sub,dept(f.t.dept).name].join(' ').toLowerCase().includes(q)):all;\n if(q!==fLimQ){fLimQ=q;fLim=300}\n const rows=hits.slice(0,fLim),tail=hits.length>rows.length?`<div class=\"shelp\">Showing ${rows.length} of ${hits.length} files <button class=\"btn\" data-fmore>Show more</button></div>`:'';");
rep(`.join('')+(all.length>300&&!q?'<div class="empty">Showing the newest 300 — search to find older files</div>':''):`, ".join('')+tail:");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
