/* Reply all = ONE message's own To + Cc (fake-address tests only). The base allCc walked EVERY message of the conversation
   (sender, To, Cc of each), so the normal case (newest mail) pulled in people from older mails. It now reads only the
   opened mail (the focus wrapper already passes just that one; otherwise the newest), and also leaves out my aliases
   (Admin -> Users). Reply and Forward are untouched. Run on .tmp/email.html */
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__ra-one')){console.log('already');process.exit(0)}
const a="(t.msgs||[]).forEach(m=>[m.email,...String(m.to||'').match(ADR_RX)||[],...String(m.cc||'').match(ADR_RX)||[]].forEach(e=>{e=String(e||'').toLowerCase();if(!e||own.has(e))return;own.add(e);out.push(e)}));\n return out.join(', ')}";
if(!s.includes(a))throw new Error('anchor');
const b="/* __ra-one: only THIS mail's own people - never anybody from the other mails of the conversation; my aliases are left out too */\n try{(typeof myAddrs==='function'?myAddrs():[]).forEach(x=>own.add(String(x).toLowerCase()))}catch(e){logErr(e)}\n {const ms=t.msgs||[],one=ms.length?[ms[ms.length-1]]:[];one.forEach(m=>[m.email,...String(m.to||'').match(ADR_RX)||[],...String(m.cc||'').match(ADR_RX)||[]].forEach(e=>{e=String(e||'').toLowerCase();if(!e||own.has(e))return;own.add(e);out.push(e)}))}\n return out.join(', ')}";
s=s.replace(a,b);fs.writeFileSync(f,s);console.log('patched');
