/* 25 Dec 2026 - Codex #150-#152, #154 (office server): one update at a time, code check does not block mail requests,
   gzip does not block, and the update stops if the recovery record cannot be saved. Patches server/local-server/server.mjs. */
const fs = require('fs'); const f = 'server/local-server/server.mjs';
let s = fs.readFileSync(f, 'utf8'); const CR = s.includes('\r\n'); if (CR) s = s.split('\r\n').join('\n');
if (s.includes('__speed10')) { console.log('already patched'); process.exit(0); }
function rep(a, b) { if (s.split(a).length !== 2) throw new Error('anchor not unique/found: ' + a.slice(0, 70)); s = s.replace(a, () => b); }
/* #150 */
rep('const writeState = (o) => { try { fs.writeFileSync(STATE_FILE, JSON.stringify(o)); } catch {} };',
    'const writeState = (o) => { try { fs.writeFileSync(STATE_FILE, JSON.stringify(o)); return true; } catch { return false; } };   /* __speed10: says whether it was saved */');
rep('  writeState({ phase: "swapping", from: prevVer, to: want, files: names, had });\n',
    '  /* __speed10 (Codex #150): no file is replaced unless the recovery record is really on disk */\n  if (writeState({ phase: "swapping", from: prevVer, to: want, files: names, had }) === false || readState().phase !== "swapping") return log("update stopped - the recovery record could not be saved, nothing was replaced");\n');
/* #151 */
rep('    const { spawnSync } = await import("node:child_process");\n',
    '    const { execFile } = await import("node:child_process");   /* __speed10: async, so mail requests are served while the code is checked */\n');
rep('      const c = spawnSync(process.execPath, ["--check", t], { encoding: "utf8", timeout: 30000 });\n',
    '      const c = await new Promise((ok) => execFile(process.execPath, ["--check", t], { encoding: "utf8", timeout: 30000 }, (err, so, se) => ok({ status: err ? (typeof err.code === "number" ? err.code : 1) : 0, stderr: se, error: err })));\n');
/* #154 */
rep('async function selfUpdate() {\n',
    'let UPD_BUSY = 0;   /* __speed10 (Codex #154): one update check at a time; a stuck one is given up after 15 minutes */\nasync function selfUpdate() {\n  if (UPD_BUSY && Date.now() - UPD_BUSY < 900000) return;\n  UPD_BUSY = Date.now();\n  try { return await selfUpdate1(); } finally { UPD_BUSY = 0; }\n}\nasync function selfUpdate1() {\n');
/* #152 */
rep('function gzipFor(rq, headers, body) {',
    'const gzipAsync = (b) => new Promise((ok, no) => zlib.gzip(b, { level: 5 }, (e, r) => (e ? no(e) : ok(r))));   /* __speed10 (Codex #152) */\nasync function gzipFor(rq, headers, body) {');
rep('    return zlib.gzipSync(body, { level: 5 });', '    return await gzipAsync(body);');
rep('        const gz = gzipFor(rq, hh, body);', '        const gz = await gzipFor(rq, hh, body);');
rep('      const gz = gzipFor(rq, hh, out);', '      const gz = await gzipFor(rq, hh, out);');
fs.writeFileSync(f, CR ? s.split('\n').join('\r\n') : s); console.log('patched');
