/* 25 Dec 2026 - Codex #163: with several rows of one conversation on screen, Down/Up always found the FIRST row of the open
   conversation, so the key got stuck. The row reached by the keyboard is remembered. Patches .tmp/email.html. */
const fs = require('fs'); const f = '.tmp/email.html';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__speed12')) { console.log('already patched'); process.exit(0); }
const a = "const rows=listRows(),i=rows.findIndex(t=>t.id===openId),t=openId&&T_(openId),k=e.key;";
const b = "const go=n=>{const x=rows[Math.max(0,Math.min(rows.length-1,n))];if(x){open(x.id);";
if (s.split(a).length !== 2 || s.split(b).length !== 2) throw new Error('anchor');
s = s.replace(a, () => "var KBR=window.__kbr;/* __speed12 */const rows=listRows(),i=(KBR&&KBR.id===openId&&rows[KBR.ix]&&rows[KBR.ix].id===openId)?KBR.ix:rows.findIndex(t=>t.id===openId),t=openId&&T_(openId),k=e.key;");
s = s.replace(b, () => "const go=n=>{const ix=Math.max(0,Math.min(rows.length-1,n)),x=rows[ix];if(x){window.__kbr={id:x.id,ix};open(x.id);");
fs.writeFileSync(f, s); console.log('patched');
