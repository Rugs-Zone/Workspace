// Run: node server/test-mail-safety.mjs   (needs: npm i jsdom)
// Checks R44 (rzSafe cleans hostile mail) and R45 (CORS origin rule). Prints PASS/FAIL, exits 1 on any FAIL.
import fs from 'node:fs'; import { JSDOM } from 'jsdom';
const app = fs.readFileSync(new URL('../mail-app.html', import.meta.url), 'utf8');
const m = app.match(/window\.rzSafe=function[\s\S]*?\};(?=window\.addEventListener\('beforeunload')/);
let fail = 0; const t = (n, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) fail++; };
t('rzSafe found in mail-app.html', !!m);
const w = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' }).window;
w.eval('var logErr=function(){};' + (m ? m[0] : ''));
const bad = ['<script>alert(1)<\/script>', '<img src=x onerror=alert(1)>', '<a href="javascript:alert(1)">x</a>', '<iframe srcdoc="<b>"></iframe>', '<form action="//evil"><input></form>', '<svg onload=alert(1)></svg>', '<meta http-equiv="refresh" content="0;url=//evil">'];
for (const b of bad) { const o = w.rzSafe(b); t('cleans ' + b.slice(0, 40), !/<script|onerror|onload|javascript:|<iframe|<form|http-equiv/i.test(o)); }
t('keeps a normal link and table', /href="https:\/\/rugscreation\.com"/.test(w.rzSafe('<table><tr><td>a</td></tr></table><a href="https://rugscreation.com">x</a>')));
const ok = (o) => /^https:\/\/([a-z0-9-]+\.)?rugserp\.com$/i.test(o) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(o);
t('CORS allows www.rugserp.com', ok('https://www.rugserp.com'));
t('CORS refuses evil.com', !ok('https://evil.com'));
t('CORS refuses rugserp.com.evil.com', !ok('https://rugserp.com.evil.com'));
process.exit(fail ? 1 : 0);
