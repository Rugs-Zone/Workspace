/* 25 Dec 2026 - Codex #148: "load older mail" and "search" had no deadline (only the list had 45 s). Patches .tmp/email.html. */
const fs = require('fs'); const f = '.tmp/email.html';
let s = fs.readFileSync(f, 'utf8');
const a = "const _ac=(action==='list'&&typeof AbortController==='function')";
if (!s.includes(a)) { console.log(s.includes('__speed11') ? 'already patched' : 'ANCHOR MISSING'); process.exit(s.includes('__speed11') ? 0 : 1); }
s = s.replace(a, () => "const _ac=(/^(list|more|find)$/.test(action)/* __speed11 */&&typeof AbortController==='function')");
fs.writeFileSync(f, s); console.log('patched');
