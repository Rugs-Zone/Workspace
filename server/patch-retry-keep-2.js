// 22 Dec 2026 bug #2: "Try again" on a failed scheduled mail sent it at once, without its files or options.
// Cause: the choices made at the first click were thrown away, so a retry started from nothing.
// Fix: the failed mail keeps the whole request (time, files, Bcc, options) in memory until it goes, and "Try again"
// uses it. If the files are gone (page reloaded) or the scheduled time has passed, nothing is sent and it says so.
// Usage: node server/patch-retry-keep-2.js .tmp/email.html   (safe to run twice)
const fs = require('fs'); const f = process.argv[2]; let s = fs.readFileSync(f, 'utf8');
if (s.includes('__retry2')) { console.log('already patched'); process.exit(0); }
function rep(a, b, times = 1) { const n = s.split(a).length - 1; if (n !== times) { console.error('FAIL: expected ' + times + ' match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); } s = s.split(a).join(b); }
const helpers = `/* __retry2: a mail that did not go keeps its whole request. Not saved with the page (files cannot be). */
function rzKeep(m,o){Object.defineProperty(m,'_opts',{value:o,writable:true,configurable:true});m.hadFiles=(o.fileList||[]).length>0;if(o.sendAt)m.schedAt=o.sendAt}
function rzFilesLost(m){const l=m._opts&&m._opts.fileList;return !!m.hadFiles&&!(l&&l.length&&l.every(x=>x instanceof Blob))}
function rzRetryStop(m){
 if(rzFilesLost(m))return 'Not sent — the files are no longer here. Write it again and attach the files again.';
 if(m.schedAt){if(!(m._opts&&m._opts.sendAt))return 'Not sent — the scheduled time was not kept. Write it again and schedule it.';
  if(m._opts.sendAt<Date.now()+60000)return 'Not sent — the scheduled time has passed. Write it again and schedule it.'}
 return ''}
`;
rep("liveSend=function(t,m,fwd,isNew){", helpers + "liveSend=function(t,m,fwd,isNew){");
rep("localId=t.id,o=NEXT_OPTS||{};NEXT_OPTS=null;", "localId=t.id,o=m._opts||NEXT_OPTS||{};NEXT_OPTS=null;rzKeep(m,o);");
rep("api('send',payload).then(async r=>{m.sending=false;", "api('send',payload).then(async r=>{m.sending=false;m._opts=null;");
rep("${m.hadFiles?' Write it again and attach the files, they are not kept here.':''}", "${rzFilesLost(m)?' Write it again and attach the files again, they are not kept here.':''}");
rep("${m.hadFiles?'':`<button class=\"btn\" data-resend=", "${rzFilesLost(m)?'':`<button class=\"btn\" data-resend=");
rep("if(b.dataset.resend){m.failed=false;", "if(b.dataset.resend){const stop=rzRetryStop(m);if(stop){toast(stop);return}m.failed=false;");
fs.writeFileSync(f, s); console.log('patched #2');
