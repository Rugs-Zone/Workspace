/* 25 Dec 2026 - Codex #161: "Send all waiting" looked for a button that does not exist (data-retry "id:i"); the real one is
   data-resend. It now does what the Try again button does for every failed mail. Patches .tmp/email.html. */
const fs = require('fs'); const f = '.tmp/email.html';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__speed8')) { console.log('already patched'); process.exit(0); }
const a = `if(m.failed){var bt=document.querySelector('[data-retry="'+t.id+':'+i+'"]');if(bt){bt.click();n++}}})});toast(n?'Sending '+n+' mail'+(n>1?'s':'')+' again':'Open a "Not sent" mail and press Try again')}`;
const b = `if(m.failed){/* __speed8: same steps as the Try again button */var stop=(typeof rzRetryStop==='function')?rzRetryStop(m):null;if(stop){skip++;return}m.failed=false;m.failErr='';try{liveSend(t,m,m.fwd,!!m.wasNew);n++}catch(x){m.failed=true;logErr(x)}}})});try{render()}catch(x){logErr(x)}toast(n?'Sending '+n+' mail'+(n>1?'s':'')+' again'+(skip?' ('+skip+' need you to open them)':''):(skip?'Open the "Not sent" mail and press Try again - '+stop0():'No failed mail to send'))}`;
if (!s.includes(a)) throw new Error('anchor not found');
s = s.replace(a, () => b);
s = s.replace("else if(a==='send'){var n=0;(S.threads", () => "else if(a==='send'){var n=0,skip=0,stop0=function(){return 'one or more need a change first'};(S.threads");
fs.writeFileSync(f, s); console.log('patched');
