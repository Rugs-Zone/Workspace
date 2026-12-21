/* Parse every inline <script> so a bad edit is caught before it reaches the live site.
   Checks: index.html and the base64 modules inside it (courier etc.); the Rugs Email app (mail-app.html,
   its own file since 28 Nov 2026); the root pages (courier_dashboard, mail, help, privacy, unsubscribe,
   birthday-photo, mail2.html); and every source file under modules/ (any depth).
   NOT checked (21 Dec 2026, on purpose): the folders mail2/ and desk/ - separate projects with their own gate.
   Old copies such as "index (11).html" are skipped.
   Usage: node server/check-scripts.js                                                            */
const fs = require('fs'), vm = require('vm');

function scripts(html, label) {
  const out = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    if (/\bsrc=/i.test(m[1])) continue;                    // external file, nothing to parse
    if (/type=["']?(?!text\/javascript|module)/i.test(m[1]) && /type=/i.test(m[1])) continue;
    out.push({ label, code: m[2], at: m.index });
  }
  return out;
}

let bad = 0, n = 0;
function run(html, label) {
  for (const s of scripts(html, label)) {
    n++;
    try { new vm.Script(s.code, { filename: label + '@' + s.at }); }
    catch (e) { bad++; console.log('FAIL ' + label + ' at char ' + s.at + ': ' + e.message); }
  }
}

const idx = fs.readFileSync('index.html', 'utf8');
run(idx, 'index.html');
console.log(n + ' inline scripts in index.html, ' + bad + ' failed');

// 21 Dec 2026: every other base64 module inside index.html is parsed too.
for (const m of idx.matchAll(/\b(?:var|let|const) ([A-Z0-9_]+_B64) = "([A-Za-z0-9+/=]+)"/g)) {
  if (m[1] === 'COURIER_HTML_B64') continue;
  const html = Buffer.from(m[2], 'base64').toString('utf8');
  if (!/<script\b/i.test(html)) continue;
  const before = n, bb = bad;
  run(html, m[1]);
  console.log(m[1] + ': ' + (n - before) + ' scripts, ' + (bad - bb) + ' failed');
}

for (const [name, re] of [['courier module', /var COURIER_HTML_B64 = "([A-Za-z0-9+/=]+)"/]]) {
  const m = re.exec(idx);
  if (!m) { console.log(name + ': NOT FOUND'); bad++; continue; }
  const before = n, bb = bad;
  run(Buffer.from(m[1], 'base64').toString('utf8'), name);
  console.log(name + ': ' + (n - before) + ' scripts, ' + (bad - bb) + ' failed');
}

for (const f of ['mail-app.html', 'courier_dashboard.html', 'mail.html', 'help.html', 'privacy.html', 'unsubscribe.html', 'birthday-photo.html', 'mail2.html']) {
  if (!fs.existsSync(f)) continue;
  const before = n, bb = bad;
  run(fs.readFileSync(f, 'utf8'), f);
  console.log(f + ': ' + (n - before) + ' scripts, ' + (bad - bb) + ' failed');
}

// 21 Dec 2026: source files in modules/ (any depth); old copies like "index (11).html" are skipped.
function walk(d) {
  let r = [];
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = d + '/' + e.name;
    if (e.isDirectory()) r = r.concat(walk(p));
    else if (/\.html$/i.test(e.name) && !/^index \(\d+\)\.html$/i.test(e.name)) r.push(p);
  }
  return r;
}
// Skipped on purpose (21 Dec 2026): modules/Maintenance/index.html is an old Google Apps Script template
// (window.MODE=<?!= ... ?> is not JavaScript) and is unused; the live module is module.html.
const SKIP = ['modules/Maintenance/index.html'];
if (fs.existsSync('modules')) for (const f of walk('modules')) {
  if (SKIP.includes(f)) continue;
  const before = n, bb = bad;
  run(fs.readFileSync(f, 'utf8'), f);
  console.log(f + ': ' + (n - before) + ' scripts, ' + (bad - bb) + ' failed');
}

console.log(bad ? '\n' + bad + ' SCRIPT(S) FAILED TO PARSE' : '\nall ' + n + ' scripts parse');
process.exit(bad ? 1 : 0);
