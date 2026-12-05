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

// Headless load: the app must start with no script errors (skipped when jsdom is not installed)
try {
  const { JSDOM, VirtualConsole } = await import('jsdom');
  const errs = []; const vc = new VirtualConsole(); vc.on('jsdomError', e => errs.push(String(e.message).slice(0, 160)));
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://www.rugserp.com/mail.html', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.fetch = () => Promise.reject(new Error('offline')); w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; w.ResizeObserver = w.IntersectionObserver; w.scrollTo = () => {}; } });
  await new Promise(r => setTimeout(r, 2500));
  ok(errs.length === 0, 'app starts in a headless browser with no script errors' + (errs.length ? ': ' + errs[0] : ''));
  ok(!!dom.window.document.querySelector('#login'), 'login screen is drawn');
  dom.window.close();
} catch (e) { if (/Cannot find (package|module)/.test(String(e.message))) console.log('SKIP headless load (jsdom not installed)'); else ok(false, 'headless load failed: ' + e.message); }

// Send-safety checks (rzSendCheck) and skip link
try {
  const { JSDOM } = await import('jsdom');
  const d2 = new JSDOM(html, { runScripts: 'dangerously', url: 'https://www.rugserp.com/mail.html', pretendToBeVisual: true,
    beforeParse(w) { w.fetch = () => Promise.reject(new Error('offline')); w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; w.ResizeObserver = w.IntersectionObserver; w.scrollTo = () => {}; } });
  await new Promise(r => setTimeout(r, 1800));
  const f = d2.window.rzSendCheck;
  ok(typeof f === 'function', 'rzSendCheck exists');
  if (f) {
    ok(f({ text: 'Please find the attached file', files: 0 }).length === 1, 'warns: attachment mentioned, none attached');
    ok(f({ text: 'Please find the attached file', files: 1 }).length === 0, 'no warning when a file is attached');
    ok(f({ text: 'There is no attachment this time', files: 0 }).length === 0, 'no warning for "no attachment"');
    ok(f({ text: 'hello', newMail: true, subject: '  ' }).length === 1, 'warns: empty subject on a new mail');
    ok(f({ text: 'hello', newMail: false, subject: '' }).length === 0, 'no subject warning on a reply');
    ok(f({ text: 'hello', rcpts: 12, internal: 12, external: 0 }).length === 1, 'warns: 12 recipients');
    ok(f({ text: 'hi', rcpts: 4, internal: 2, external: 2 }).length === 1, 'warns: company + outside mix');
  }
  ok(!!d2.window.document.querySelector('.rzskip'), 'skip link is in the page');
  d2.window.close();
} catch (e) { if (!/Cannot find (package|module)/.test(String(e.message))) ok(false, 'send-check test failed: ' + e.message); }

// Admin live tester renders and escapes
try {
  const { JSDOM } = await import('jsdom');
  const d3 = new JSDOM(html, { runScripts: 'dangerously', url: 'https://www.rugserp.com/mail.html', pretendToBeVisual: true,
    beforeParse(w) { w.fetch = () => Promise.reject(new Error('offline')); w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; w.ResizeObserver = w.IntersectionObserver; w.scrollTo = () => {}; } });
  await new Promise(r => setTimeout(r, 1500));
  const w3 = d3.window;
  ok(typeof w3.testerHTML === 'function', 'Live tester page exists');
  if (w3.testerHTML) {
    w3.TST.rows = [{ mailbox: 'a@x.com', name: 'A', ok: false, checks: [{ name: 's', ok: true, ms: 1, info: 'ok' }, { name: 'g', ok: true, ms: 1, info: 'ok' }, { name: 'st', ok: false, ms: 1, err: '<b>bad</b>' }, { name: 'at', ok: true, ms: 1, info: 'ok' }] }];
    w3.TST.users = [{ name: 'R', login: 'r', role: 'X', active: true, issues: ['no department'] }];
    const h = w3.testerHTML();
    ok(h.includes('&lt;b&gt;bad') && !h.includes('<b>bad</b>'), 'tester escapes server text');
    ok(h.includes('1 with problems') && h.includes('no department'), 'tester shows problems');
  }
  d3.window.close();
} catch (e) { if (!/Cannot find (package|module)/.test(String(e.message))) ok(false, 'tester test failed: ' + e.message); }

// Admin page: the Live tester tab shows on every admin tab and its page draws
try {
  const { JSDOM } = await import('jsdom');
  const d4 = new JSDOM(html, { runScripts: 'dangerously', url: 'https://www.rugserp.com/mail.html', pretendToBeVisual: true,
    beforeParse(w) { w.fetch = () => Promise.reject(new Error('offline')); w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; w.ResizeObserver = w.IntersectionObserver; w.scrollTo = () => {}; } });
  await new Promise(r => setTimeout(r, 1500));
  const res = JSON.parse(d4.window.eval(`(function(){var res={};PEOPLE.push({id:'adm',name:'Adm',role:'Admin',login:'adm',active:true,dept:(DEPTS[0]||{}).id});ME='adm';['overview','srv','probs','rules','tester'].forEach(function(t){adminTab=t;try{res[t]=pageAdmin().indexOf('data-atab="tester"')>0}catch(e){res[t]=false}});return JSON.stringify(res)})()`));
  for (const t of Object.keys(res)) ok(res[t] === true, 'Admin tab "' + t + '" shows the Live tester button');
  d4.window.close();
} catch (e) { if (!/Cannot find (package|module)/.test(String(e.message))) ok(false, 'admin page test failed: ' + e.message); }
console.log(pass + ' PASS, ' + fail + ' FAIL'); process.exit(fail ? 1 : 0);
