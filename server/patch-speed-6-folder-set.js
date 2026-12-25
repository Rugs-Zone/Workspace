/* 25 Dec 2026 - Codex #130: the personal-folder check rebuilt the folder list and scanned the whole mailbox for EVERY row.
   Now the folder names are collected once per list pass (a Set). Patches .tmp/email.html. */
const fs = require('fs'); const f = '.tmp/email.html';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__speed6')) { console.log('already patched'); process.exit(0); }
const a = /function live\(f\)\{try\{return myFolders\(\)\.indexOf\(f\)>=0\}catch\(e\)\{logErr\(e,'pfold'\);return false\}\}/;
const b = /var _lr=listRows;listRows=function\(\)\{var r=_lr\.apply\(this,arguments\);try\{var map=PF\(\);/;
if (!a.test(s) || !b.test(s)) throw new Error('anchor not found');
s = s.replace(a, () => "var _LV=null;/* __speed6: folder names built once per list pass */function live(f){try{if(!_LV)_LV=new Set(myFolders());return _LV.has(f)}catch(e){logErr(e,'pfold');return false}}");
s = s.replace(b, () => "var _lr=listRows;listRows=function(){_LV=null;var r=_lr.apply(this,arguments);try{var map=PF();");
fs.writeFileSync(f, s); console.log('patched');
