// 22 Dec 2026 bug #29: a file that was unticked could come back into a Forward.
// Cause: the download attached its file without looking at the tick again, and the queue of ticked files still
// downloaded one that had been unticked while it waited.
// Fix: check the tick before and after each download, one download per file at a time, and untick removes only the
// file that box itself added (not another file with the same name and size).
// Usage: node server/patch-fwd-untick-29.js .tmp/email.html   (safe to run twice)
const fs = require('fs'); const f = process.argv[2]; let s = fs.readFileSync(f, 'utf8');
if (s.includes('__fwd29')) { console.log('already patched'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('FAIL: expected 1 match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); } s = s.replace(a, () => b); }
rep("const pull=(i,cb,after)=>{const a=OA[i];if(!a){after&&after(false);return}\n   if(!own.isConnected)return;\n   stat(cb,'getting it…');",
    "const busy=new Set()/* __fwd29 */,has=a=>{const inp=own.querySelector('#cat');return !!(a.file&&inp&&inp._olk&&inp._olk.includes(a.file))};\n  const pull=(i,cb,after)=>{const a=OA[i];if(!a){after&&after(false);return}\n   if(!own.isConnected)return;\n   if(!cb.checked||busy.has(i)||has(a)){after&&after(false);return}\n   busy.add(i);stat(cb,'getting it…');");
rep("if(!own.isConnected)return;\n    const bin=atob(r.b64||'')",
    "busy.delete(i);if(!own.isConnected)return;\n    if(!cb.checked){stat(cb,'');after&&after(false);return}\n    const bin=atob(r.b64||'')");
rep(".catch(e=>{if(!own.isConnected)return;stat(cb,'could not be fetched');",
    ".catch(e=>{busy.delete(i);if(!own.isConnected)return;\n    if(!cb.checked){stat(cb,'');after&&after(false);return}\n    stat(cb,'could not be fetched');");
rep("const j=inp._olk.findIndex(x=>x.name===a.name&&(!a.file||x.size===a.file.size));",
    "const j=inp._olk.indexOf(a.file);");
fs.writeFileSync(f, s); console.log('patched #29');
