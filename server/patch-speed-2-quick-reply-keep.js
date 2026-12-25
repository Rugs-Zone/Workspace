/* 25 Dec 2026 - Codex #160: Quick reply text (and promise/date) is kept per conversation, so switching rows,
   Boost and reloads do not lose it. Cleared only when the reply is sent. Patches .tmp/email.html. */
const fs = require('fs'); const f = '.tmp/email.html';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__speed2')) { console.log('already patched'); process.exit(0); }
function rep(re, fn) { if (!re.test(s)) throw new Error('anchor not found: ' + re); s = s.replace(re, fn); }
/* 1. restore when a conversation is drawn without a live box to copy from */
rep(/ _rrBase\(\);const nq=\$\('#qr'\);if\(nq\)nq\.dataset\.t=String\(openId\);/, m =>
  " _rrBase();const nq=$('#qr');if(nq)nq.dataset.t=String(openId);" +
  "/* __speed2: a draft saved for this conversation comes back */if(nq&&!keep){try{const d=rzQrGet(openId);if(d){nq.value=d.v||'';if($('#qrP'))$('#qrP').value=d.p||'';if($('#qrD'))$('#qrD').value=d.d||''}}catch(e){logErr(e)}}");
/* 2. the store, placed just before renderRead is wrapped */
rep(/const _rrBase=renderRead;/, m =>
  "/* __speed2 (25 Dec 2026, Codex #160): one Quick-reply draft per user and conversation, kept in this tab's session storage */\n" +
  "const QRD_K='rz-qrd';let QRD_T=0;\n" +
  "function qrdAll(){try{return JSON.parse(sessionStorage.getItem(QRD_K)||'{}')}catch(e){return {}}}\n" +
  "function rzQrGet(id){try{const d=qrdAll()[ME+'|'+id];return d&&(d.v||d.p||d.d)?d:null}catch(e){return null}}\n" +
  "function rzQrPut(id,v,p,d){try{const a=qrdAll(),k=ME+'|'+id;if(v||p||d)a[k]={v:v||'',p:p||'',d:d||''};else delete a[k];sessionStorage.setItem(QRD_K,JSON.stringify(a))}catch(e){logErr(e)}}\n" +
  "window.rzQrDrop=function(id){rzQrPut(id,'','','')};\n" +
  "window.rzQrAny=function(){try{const a=qrdAll();return Object.keys(a).some(k=>k.indexOf(ME+'|')===0)||!!($('#qr')&&$('#qr').value.trim())}catch(e){return true}};\n" +
  "document.addEventListener('input',e=>{const x=e.target;if(!x||!x.id||!/^(qr|qrP|qrD)$/.test(x.id))return;clearTimeout(QRD_T);const id=openId;QRD_T=setTimeout(()=>{if($('#qr'))rzQrPut(id,$('#qr').value,$('#qrP')?.value,$('#qrD')?.value)},250)},true);\n" +
  "window.addEventListener('pagehide',()=>{try{if($('#qr')&&openId)rzQrPut(openId,$('#qr').value,$('#qrP')?.value,$('#qrD')?.value)}catch(e){logErr(e)}});\n" +
  "const _rrBase=renderRead;");
/* 3. a click that sends removes the saved draft */
rep(/\/\* __qclr44: emptied first, so the redraw has nothing to put back \*\//, m => m + "try{rzQrDrop(t.id)}catch(e){logErr(e)}");
/* 4. Boost and the one-time desktop clean-up wait while a Quick reply holds text */
rep(/function writing\(\)\{var ed=document\.querySelector\('#layer #cb'\);if\(!ed\)return false;/, m =>
  "function writing(){try{if(window.rzQrAny&&rzQrAny())return true}catch(e){logErr(e)}var ed=document.querySelector('#layer #cb');if(!ed)return false;");
rep(/function writing\(\)\{try\{return !!document\.querySelector\('#layer \[data-send\], #layer \[contenteditable="true"\]'\)\}catch\(e\)\{return true\}\}/, m =>
  "function writing(){try{if(window.rzQrAny&&rzQrAny())return true;return !!document.querySelector('#layer [data-send], #layer [contenteditable=\"true\"]')}catch(e){return true}}");
fs.writeFileSync(f, s); console.log('patched');
