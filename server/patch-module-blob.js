/* patch-module-blob.js — 1 Dec 2026
   Replaces ONE module's base64 blob inside index.html. Works on raw BYTES and splices
   only the base64 itself, so no other byte of index.html (line endings included) can
   change. The anchor must occur exactly once.
   Run: node server/patch-module-blob.js <VAR_NAME> <source html file>
   e.g. node server/patch-module-blob.js BDAY_HTML_B64 modules/Birthday/module.html */
const fs = require('fs');

const VAR = process.argv[2], SRC = process.argv[3];
if (!VAR || !SRC) throw new Error('usage: node server/patch-module-blob.js <VAR> <file>');

const b64 = Buffer.from(fs.readFileSync(SRC).toString('base64'), 'ascii');
if (!/^[A-Za-z0-9+/=]+$/.test(b64.toString('ascii'))) throw new Error('bad base64');

const H = fs.readFileSync('index.html');
const PRE = Buffer.from('var ' + VAR + ' = "', 'ascii');
const i = H.indexOf(PRE);
if (i < 0) throw new Error(VAR + ' not found in index.html');
if (H.indexOf(PRE, i + 1) >= 0) throw new Error(VAR + ' found more than once');
const a = i + PRE.length;
const b = H.indexOf(0x22, a);               // the closing double quote
if (b < 0) throw new Error('end quote of blob not found');

if (H.slice(a, b).equals(b64)) { console.log('already up to date, nothing written'); process.exit(0); }
console.log('blob b64', b - a, '->', b64.length, '| source bytes', H.length ? fs.statSync(SRC).size : 0);
fs.writeFileSync('index.html', Buffer.concat([H.slice(0, a), b64, H.slice(b)]));
console.log('written, index.html', H.length, '->', fs.statSync('index.html').size, 'bytes');
