// Smoke test for Rugs Email: every script must parse, key functions must exist, build must match mail-version.txt.
// Run: node server/test-mail-smoke.mjs
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')), '..');
const html = fs.readFileSync(path.join(root, 'mail-app.html'), 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const scripts = [...html.matchAll(/<script(?![^>]*\ssrc)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
ok(scripts.length > 30, scripts.length + ' script blocks found');
scripts.forEach((s, i) => { try { new vm.Script(s); } catch (e) { ok(false, 'script ' + i + ' has a syntax error: ' + e.message); } });
ok(true, 'all scripts parsed');
for (const n of ['allCc', 'friendly', 'attFetch', 'attSave', 'rzSafe', 'logErr', 'compose', 'toast', 'delUserDlg'])
  ok(new RegExp('(function\\s+' + n + '\\b|window\\.' + n + '\\s*=|const\\s+' + n + '\\s*=)').test(html), 'has ' + n);
const b = (html.match(/APP_BUILD='([^']+)'/) || [])[1];
const v = fs.readFileSync(path.join(root, 'mail-version.txt'), 'utf8').trim();
ok(b === v, 'APP_BUILD ' + b + ' = mail-version.txt ' + v);
ok(!/hashPw\(/.test(html), 'no client-side password hashing');
ok(!/catch\s*\((?!_)\w+\)\s*\{\s*\}/.test(html), 'no empty catch blocks');
console.log(pass + ' PASS, ' + fail + ' FAIL'); process.exit(fail ? 1 : 0);
