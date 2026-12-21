// 21 Dec 2026 bug #79: a file of a Forward that was closed (or replaced) could land in ANOTHER buyer's new mail.
// Cause: all windows are drawn into the one shared #layer; a late download called addFiles(), which looks up #cat
// inside #layer at that moment - the NEW window's. Fix: each compose remembers its OWN .dlg ("own") and adds /
// removes files only there; a download that finishes after its window is gone (not on the page any more) is dropped.
// A window that is only MINIMISED stays on the page, so its files are still added (to itself, not to another window).
// Usage: node server/patch-fwd-att-79.js .tmp/email.html   (safe to run twice)
const fs = require('fs');
const f = process.argv[2];
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__fwd79')) { console.log('already patched'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('FAIL: expected 1 match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); } s = s.replace(a, () => b); }
rep("const ed=L.querySelector('#cb'),q=x=>L.querySelector(x);",
    "const ed=L.querySelector('#cb'),q=x=>L.querySelector(x),own=L.querySelector('.dlg')/* __fwd79 */;");
rep("const inp=q('#cat');if(!inp){toast('Attach is not ready yet - use the Attach button');return 0}",
    "const inp=own.querySelector('#cat');if(!inp){toast('Attach is not ready yet - use the Attach button');return 0}");
rep("if(typeof preWatch==='function')preWatch(f,()=>cfRender(L))});\n  if(!added.length)return 0;\n  cfSync(inp);cfRender(L);",
    "if(typeof preWatch==='function')preWatch(f,()=>cfRender(own))});\n  if(!added.length)return 0;\n  cfSync(inp);cfRender(own);");
rep("const pull=(i,cb,after)=>{const a=OA[i];if(!a){after&&after(false);return}\n   stat(cb,'getting it…');",
    "const pull=(i,cb,after)=>{const a=OA[i];if(!a){after&&after(false);return}\n   if(!own.isConnected)return;\n   stat(cb,'getting it…');");
rep("api('attachment',attDupSz(t.msgs[a.mi],a)?{mailbox:t.box,gmailId:a.gid,name:a.name,size:a.size}:{mailbox:t.box,gmailId:a.gid,name:a.name}).then(r=>{\n    const bin=",
    "api('attachment',attDupSz(t.msgs[a.mi],a)?{mailbox:t.box,gmailId:a.gid,name:a.name,size:a.size}:{mailbox:t.box,gmailId:a.gid,name:a.name}).then(r=>{\n    if(!own.isConnected)return;\n    const bin=");
rep(".catch(e=>{stat(cb,'could not be fetched');cb.checked=false;",
    ".catch(e=>{if(!own.isConnected)return;stat(cb,'could not be fetched');cb.checked=false;");
rep("const drop=a=>{const inp=q('#cat');if(!inp||!inp._olk)return;\n   const j=inp._olk.findIndex(x=>x.name===a.name&&(!a.file||x.size===a.file.size));\n   if(j>=0){inp._olk.splice(j,1);cfSync(inp);cfRender(L);",
    "const drop=a=>{const inp=own.querySelector('#cat');if(!inp||!inp._olk)return;\n   const j=inp._olk.findIndex(x=>x.name===a.name&&(!a.file||x.size===a.file.size));\n   if(j>=0){inp._olk.splice(j,1);cfSync(inp);cfRender(own);");
fs.writeFileSync(f, s);
console.log('patched #79');
