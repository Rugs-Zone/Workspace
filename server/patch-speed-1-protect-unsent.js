/* 25 Dec 2026 - Codex #129: memory cleanup must never shorten unsent / failed / unsaved mail.
   Patches .tmp/email.html (node server/mailapp-b64.js decode first, encode after). */
const fs = require('fs');
const f = '.tmp/email.html';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__speed1')) { console.log('already patched'); process.exit(0); }
const re1 = /function stripLoaded\(t\)\{(\r?\n) let freed=0;/;
if (!re1.test(s)) throw new Error('anchor stripLoaded not found');
s = s.replace(re1, (m0, nl) =>
  "/* __speed1 (25 Dec 2026, Codex #129): unsent, failed or unsaved mail is never trimmed, so Try again sends the whole original. */" + nl +
  "function memHoldMsg(m){try{return !!(m&&(m.sending||m.failed||m._local||m.sched||m.scheduled))}catch(e){return false}}" + nl +
  "function memHoldThread(t){try{return !!(t&&(t._local||t._new||t._dirty||(t.msgs||[]).some(memHoldMsg)))}catch(e){return false}}" + nl +
  "function stripLoaded(t){" + nl + " let freed=0;" + nl + " if(memHoldThread(t))return 0;");
const re2 = /if\(!m\|\|!m\.wasLight\|\|m\.saved\)return 0;/;
if (!re2.test(s)) throw new Error('anchor freeMsg not found');
s = s.replace(re2, 'if(!m||!m.wasLight||m.saved||(typeof memHoldMsg==="function"&&memHoldMsg(m)))return 0;');
fs.writeFileSync(f, s);
console.log('patched');
