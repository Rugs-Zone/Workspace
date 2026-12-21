// 21 Dec 2026 bug #80: a removed file's contents could be sent instead of the new file (same name, size, date).
// Cause: the read-ahead cache PRE_B64 was keyed by name|size|date only, and a removed file was never dropped.
// Fix: the key starts with a number that belongs to the real File object (WeakMap), so a different file can never
// pick up another file's content; removed files are dropped from the cache. PRE_B64 stays a Map (M1 trims it).
// Usage: node server/patch-att-swap-80.js .tmp/email.html   (safe to run twice)
const fs = require('fs'); const f = process.argv[2]; let s = fs.readFileSync(f, 'utf8');
if (s.includes('__att80')) { console.log('already patched'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('FAIL: expected 1 match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); } s = s.replace(a, () => b); }
rep("const preKey = f => (f && f.name) + '|' + (f && f.size) + '|' + (f && f.lastModified || 0);",
    "const PRE_ID = new WeakMap(); let PRE_N = 0; /* __att80 */\nconst preKey = f => { let id = 0; try { if (f && typeof f === 'object') { id = PRE_ID.get(f); if (!id) { id = ++PRE_N; PRE_ID.set(f, id) } } } catch (e) { logErr(e) } return id + '|' + (f && f.name) + '|' + (f && f.size) + '|' + (f && f.lastModified || 0) };\nfunction preDrop(f) { try { PRE_B64.delete(preKey(f)) } catch (e) { logErr(e) } }");
rep("if(j>=0){inp._olk.splice(j,1);cfSync(inp);cfRender(own);toast('Removed '+a.name)}};",
    "if(j>=0){const rf=inp._olk[j];inp._olk.splice(j,1);preDrop(rf);cfSync(inp);cfRender(own);toast('Removed '+a.name)}};");
rep("if(r){const i=+r.dataset.cfr,x=inp._olk[i];inp._olk.splice(i,1);cfSync(inp);cfRender(L);",
    "if(r){const i=+r.dataset.cfr,x=inp._olk[i];inp._olk.splice(i,1);if(x)preDrop(x);cfSync(inp);cfRender(L);");
fs.writeFileSync(f, s); console.log('patched #80');
