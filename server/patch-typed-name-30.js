// 22 Dec 2026 bug #30: a typed name could select the wrong colleague.
// Cause: only the FIRST word of what was typed was compared (digits and symbols removed first), so "aamir2" or a
// buyer "Robin Smith" silently became a colleague.
// Fix: only a full name or an address name fills in by itself. A first name alone never picks anybody (even when
// only one colleague has it, or it is also the address name): Send and "Check names" show a list and the sender
// chooses. "Check names" also keeps what it cannot read, and a new group is not saved with a name left out.
// Usage: node server/patch-typed-name-30.js .tmp/email.html   (safe to run twice)
const fs = require('fs'); const f = process.argv[2]; let s = fs.readFileSync(f, 'utf8');
if (s.includes('__name30')) { console.log('already patched'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('FAIL: expected 1 match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); } s = s.replace(a, () => b); }

// 1. the matching
const from = s.indexOf('function fixRcpt(raw){'), to = s.indexOf('function sendReply(', from);
if (from < 0 || to < 0) { console.error('FAIL: fixRcpt not found'); process.exit(1); }
s = s.slice(0, from) + `function fixRcpt(raw){const ok=[],bad=[],ask=[];/* __name30 */
 try{String(raw||'').split(/[,;\\n]+/).forEach(tok=>{tok=tok.trim();if(!tok)return;
  const n=normRcpt(tok);if(n){const _left=tok.replace(/[^\\s<>,;"'()\\[\\]]+@[^\\s<>,;"'()\\[\\]]+/g,'');if(/@/.test(_left)){bad.push(_left.trim().split(/\\s+/).find(w=>/@/.test(w))||tok);return}ok.push(n);return}
  let hit=null,list=[];try{const low=v=>String(v||'').toLowerCase().replace(/\\s+/g,' ').trim(),k=low(tok).replace(/\\.+$/,'');
   const all=PEOPLE.filter(p=>p.active!==false&&p.login);
   /* one word that is somebody's first name: never picked silently */
   if(k&&k.indexOf(' ')<0)list=all.filter(p=>low(p.name).split(' ')[0]===k);
   if(k&&!list.length){let c=all.filter(p=>low(p.name)===k);if(!c.length)c=all.filter(p=>low(p.login).split('@')[0]===k);
    if(c.length===1)hit=c[0].login;else list=c}}catch(e){logErr(e)}
  if(hit)ok.push(hit);else{bad.push(tok);if(list.length)ask.push({tok,list})}})}catch(e){logErr(e)}
 return {v:normRcpt(ok.join(', ')),bad,ask}}
/* __name30: the sender chooses. Asks for one typed name at a time, box by box; never sends by itself. */
function askRcpt(boxes,done){
 for(const box of boxes){if(!box)continue;const q=fixRcpt(box.value).ask[0];if(!q)continue;
  const w=document.createElement('div');w.className='rzab rzpick';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-label','Choose who you mean');
  w.innerHTML='<div class="box"><header><b>Who is \\u201c'+esc(q.tok.slice(0,40))+'\\u201d?</b></header><ul>'+q.list.map(p=>'<li><button type="button" class="btn" data-pk="'+esc(p.login)+'" style="width:100%;text-align:left;margin:3px 0;min-height:40px"><b>'+esc(p.name)+'</b> \\u00b7 '+esc(p.login)+'</button></li>').join('')+'</ul><footer><button type="button" class="btn" data-pkx>None of these - I will type the address</button></footer></div>';
  const onKey=e=>{if(e.key==='Escape'&&w.isConnected){e.preventDefault();e.stopImmediatePropagation();close()}},off=()=>{window.removeEventListener('keydown',onKey,true);w.remove()};
  window.addEventListener('keydown',onKey,true);/* before the app's own Escape */
  const close=()=>{off();try{box.focus()}catch(e){logErr(e)}};
  w.addEventListener('click',e=>{const b=e.target.closest('[data-pk]');
   if(!b){if(e.target===w||e.target.closest('[data-pkx]'))close();return}
   let swapped=false;box.value=box.value.split(/[,;\\n]+/).map(x=>x.trim()).filter(Boolean).map(x=>{if(!swapped&&x===q.tok){swapped=true;return b.dataset.pk}return x}).join(', ');
   box.dispatchEvent(new Event('input',{bubbles:true}));off();if(!askRcpt(boxes,done)&&done)done()});
  document.body.appendChild(w);w.querySelector('[data-pk]').focus();return true}
 return false}
` + s.slice(to);

// 2. Send: ask before anything else is checked or sent
rep("const toRaw=q('#ct').value.trim(),_fxT=fixRcpt(toRaw),toV=_fxT.v;",
    "if(askRcpt([q('#ct'),q('#cc')],()=>toast('Check the names, then press Send')))return;\n  const toRaw=q('#ct').value.trim(),_fxT=fixRcpt(toRaw),toV=_fxT.v;");

// 3. Check names: keep what cannot be read, then ask
rep("try{var r=fixRcpt(i.value);if(r.v!==i.value){i.value=r.v;n++}bad=bad.concat(r.bad||[])}catch(e){logErr(e)}});",
    "try{var r=fixRcpt(i.value),nv=r.bad.length?i.value.split(/[,;\\n]+/).map(function(x){x=x.trim();if(!x)return '';var one=fixRcpt(x);return one.bad.length?x:one.v}).filter(Boolean).join(', '):r.v;if(nv!==i.value){i.value=nv;n++}bad=bad.concat(r.bad||[])}catch(e){logErr(e)}});\n  if(askRcpt(['#ct','#cc','#cbcc'].map(function(id){return L.querySelector(id)})))return;");

// 4. New group: do not save it with a name silently left out
rep("var r=fixRcpt(String(v||''));var em=",
    "var r=fixRcpt(String(v||''));if(r.bad.length){toast('\"'+r.bad[0].slice(0,40)+'\" is not a full name or address - group not saved');return}var em=");
fs.writeFileSync(f, s); console.log('patched #30');
