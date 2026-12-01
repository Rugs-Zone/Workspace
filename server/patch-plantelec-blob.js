/* patch-plantelec-blob.js — 1 Dec 2026
   Re-encodes modules/Maintenance/module.html (UTF-8) into the PLANTELEC_HTML_B64
   value in index.html. Changes nothing else in index.html.
   Run: node server/patch-plantelec-blob.js */
const fs = require('fs');
const SRC = 'modules/Maintenance/module.html';
const PRE = 'var PLANTELEC_HTML_B64 = "';

let H = fs.readFileSync('index.html', 'utf8');
const i = H.indexOf(PRE);
if (i < 0 || H.indexOf(PRE, i + 1) >= 0) throw new Error('PLANTELEC_HTML_B64 anchor not unique/absent');
const a = i + PRE.length;
const b = H.indexOf('"', a);
if (b < 0) throw new Error('end quote of blob not found');

const old = H.slice(a, b);
const b64 = Buffer.from(fs.readFileSync(SRC)).toString('base64');
if (!/^[A-Za-z0-9+/=]+$/.test(b64)) throw new Error('bad base64');
if (old === b64) { console.log('already up to date, nothing written'); process.exit(0); }

H = H.slice(0, a) + b64 + H.slice(b);
fs.writeFileSync('index.html', H);
console.log('blob replaced: b64', old.length, '->', b64.length, '| source bytes', fs.statSync(SRC).size);
