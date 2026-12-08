// 8 Dec 2026: Reply all put mailer-daemon@googlemail.com in Cc (a bounce notice earlier in the thread, or an earlier mail that
// had it in Cc). System addresses (mailer-daemon, postmaster, no-reply, bounces, shadow.outlook.com ids) are never people:
// they are dropped from the Reply / Reply all fields the moment the window opens, and again on the server when sending Cc/Bcc.
const fs=require('fs');
const B='server/local-server/rugs-mail.bundle.mjs';let b=fs.readFileSync(B,'utf8');
if(!b.includes('__sysaddr')){
 const O='const cc = oneLine(p.cc), bcc = oneLine(p.bcc);';
 if(b.split(O).length!==2){console.log('bundle anchor not unique');process.exit(1)}
 const N='/* __sysaddr 8 Dec 2026 */ const __sys = (x) => /^(mailer-daemon|postmaster|no-?reply|do-?not-?reply|bounces?[+\\-_a-z0-9]*|abuse)@/i.test(x) || /@(shadow\\.outlook\\.com|googlemail\\.com)$/i.test(x) && /^(mailer-daemon|postmaster)@/i.test(x);\n  const __clean = (s) => String(s || "").split(/[,;]/).map((x) => x.trim()).filter((x) => x && !__sys((x.match(/[^\\s<>"]+@[^\\s<>"]+/) || [x])[0])).join(", ");\n  const cc = oneLine(__clean(p.cc)), bcc = oneLine(__clean(p.bcc));';
 b=b.replace(O,()=>N);fs.writeFileSync(B,b);console.log('bundle patched')}else console.log('bundle already');
const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
const BLOCK=`<script>/* __sysaddr:start 8 Dec 2026 - see server/patch-no-system-addr.js */
(function(){
var SYS=/^(mailer-daemon|postmaster|no-?reply|do-?not-?reply|bounces?[+\\-_a-z0-9]*|abuse)@/i,SHD=/@shadow\\.outlook\\.com$/i;
function bad(x){x=String(x||'').trim().toLowerCase();return SYS.test(x)||SHD.test(x)}
function clean(v){return String(v||'').split(/[,;]/).map(function(x){return x.trim()}).filter(function(x){if(!x)return false;var a=(x.match(/[^\\s<>"]+@[^\\s<>"]+/)||[x])[0];return !bad(a)}).join(', ')}
try{var _ac=allCc;allCc=function(t){return clean(_ac.apply(this,arguments))}}catch(e){}
try{var _rt=replyTo;replyTo=function(t){var r=_rt.apply(this,arguments);var c=clean(r);return c||(bad(r)?'':r)}}catch(e){}
try{var _cp=compose;compose=function(o){var r=_cp.apply(this,arguments);
 [0,60,250,700].forEach(function(ms){setTimeout(function(){['#ct','#cc'].forEach(function(q){var e=document.querySelector('#layer '+q);if(e&&e.value){var c=clean(e.value);if(c!==e.value.trim())e.value=c}})},ms)});return r}}catch(e){}
})();/* __sysaddr:end */</script>`;
const a=s.indexOf('<script>/* __sysaddr:start'),z=s.indexOf('/* __sysaddr:end */</script>');
if(a>=0&&z>a)s=s.slice(0,a)+BLOCK+s.slice(z+'/* __sysaddr:end */</script>'.length);else s=s+'\n'+BLOCK+'\n';
s=s.replace(/APP_BUILD='(2026-12-08)-(\d+)'/,(m,d,n)=>"APP_BUILD='"+d+"-"+(+n+1)+"'");
fs.writeFileSync(f,s);console.log('app patched');
