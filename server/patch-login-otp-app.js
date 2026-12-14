// patch-login-otp-app.js - 14 Dec 2026: app side of the daily WhatsApp sign-in code (__otp14). Safe to run twice.
// (1) a 423 {otp:true} answer opens the code box (never signs out); (2) sign in with email only + WhatsApp code.
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, "..", ".tmp", "email.html");
let s = fs.readFileSync(f, "utf8");
if (s.includes("__otp14")) { console.log("already patched"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("anchor not found once: " + a.slice(0, 80)); s = s.replace(a, b); };
// api(): otp actions need no token / no wait; 423 opens the code box
rep("if(action!=='login'){if(!TOKEN)throw new Error('Please sign in');if(action!=='boot'&&!window.__rzAuthOk)",
    "if(action!=='login'&&action!=='otpStart'&&action!=='otpLogin'){if(!TOKEN)throw new Error('Please sign in');if(action!=='boot'&&!/^otp/.test(action)&&!window.__rzAuthOk)");
rep(" if(!r.ok||j.error){if(r.status===401&&action!=='login'&&window.__liveReady)sessionEnd(j.error);",
    " /* __otp14 14 Dec 2026: today's WhatsApp code is needed (new day starts 9 PM IST). The sign-in is LOCKED, not ended: saved mail stays. Start-up waits for the code; other calls stop quietly until it is typed. */\n if(r.status===423&&j&&j.otp&&!/^otp/.test(action)){const w=window.__otpAsk(j);if(action==='boot'){await w;return api(action,p)}throw new Error('Waiting for today\\'s WhatsApp code')}\n if(!r.ok||j.error){if(r.status===401&&action!=='login'&&window.__liveReady)sessionEnd(j.error);");
rep("if((action==='boot'||action==='login')&&!window.__rzAuthOk)", "if((action==='boot'||action==='login'||action==='otpLogin')&&!window.__rzAuthOk)");
// code box
rep("function sessionEnd(msg){", `/* __otp14 code box */
window.__otpAsk=function(j){if(window.__otpP)return window.__otpP;
 window.__otpP=new Promise(done=>{const d=document.createElement('div');d.id='otpBox';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','otpH');
  d.innerHTML='<div class="otpcard"><h2 id="otpH">Today\\'s sign-in code</h2><p class="lgsub">We send a 6-digit code to your WhatsApp'+(j.last4?' (number ending <b>'+esc(j.last4)+'</b>)':'')+' from Rugs Zone. Type it here once a day; after 9 PM a new code is asked. Your mail stays on this PC.</p>'
   +'<input id="otpC" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" aria-label="6-digit code"><p class="lgerr" id="otpE" hidden></p>'
   +'<button class="btn pri lgbtn" type="button" id="otpGo">Unlock</button><button class="btn" type="button" id="otpRe">Send the code again</button></div>';
  document.body.appendChild(d);const E=d.querySelector('#otpE'),C=d.querySelector('#otpC'),G=d.querySelector('#otpGo');
  const say=(m,bad)=>{E.hidden=false;E.textContent=m;E.style.color=bad?'':'var(--muted)'};
  const send=async()=>{try{const r=await api('otpSend');say('Code sent to WhatsApp'+(r.last4?' ending '+r.last4:'')+'. It works for 5 minutes.')}catch(e){say(e.message,1)}};
  const go=async()=>{const c=C.value.replace(/\\D/g,'');if(c.length!==6){say('Type the 6 digits from WhatsApp.',1);return}G.disabled=true;G.textContent='Checking…';
   try{await api('otpVerify',{code:c});d.remove();window.__otpP=null;done();try{toast('Unlocked for today')}catch(e){logErr(e)}}catch(e){say(e.message,1);G.disabled=false;G.textContent='Unlock';C.select()}};
  G.onclick=go;d.querySelector('#otpRe').onclick=send;C.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go()}});
  C.addEventListener('input',()=>{if(C.value.replace(/\\D/g,'').length===6)go()});
  send();setTimeout(()=>C.focus(),50)});
 return window.__otpP};
function sessionEnd(msg){`);
// styles
rep(".lgerr{margin:0;color:var(--red);font-size:13px;font-weight:600}",
    ".lgerr{margin:0;color:var(--red);font-size:13px;font-weight:600}\n/* __otp14 */#otpBox{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center}#otpBox .otpcard{background:var(--bg,#fff);color:var(--fg,#111);border-radius:10px;padding:24px;width:min(380px,92vw);display:flex;flex-direction:column;gap:12px;box-shadow:0 10px 40px rgba(0,0,0,.3)}#otpBox h2{margin:0;font-size:18px}#otpC{font-size:22px;letter-spacing:6px;text-align:center;padding:10px;border:1px solid var(--line,#ccc);border-radius:6px}#otpBox .btn{min-height:40px}.lgnote{margin:0;color:var(--muted);font-size:12.5px;line-height:1.5}");
// login screen: email only -> WhatsApp code
rep(`<label for="lgP">Password</label><input type="password" id="lgP" autocomplete="current-password" required></div>`,
    `<label for="lgP">Password</label><input type="password" id="lgP" autocomplete="current-password"></div>
  <div class="fld" id="lgCf" hidden><label for="lgC">Code from WhatsApp</label><input id="lgC" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code"></div>`);
rep(`<button class="btn pri lgbtn" type="button" id="lgGo">Sign in</button>\n </div></div>\`;`,
    `<button class="btn pri lgbtn" type="button" id="lgGo">Sign in</button>
  <p class="lgnote">No password? Type only your email and press Sign in. A code comes on your WhatsApp.</p>
 </div></div>\`;`);
rep(`  if(!pw){err.hidden=false;err.textContent='Enter your password.';return}`,
    `  const lgin=raw.includes('@')?raw:raw+'@'+DOMAIN,cf=$('#lgCf'),code=($('#lgC')?.value||'').replace(/\\D/g,'');
  if(!pw){bt.disabled=true;err.hidden=true;try{if(cf.hidden||!code){bt.textContent='Sending code…';const r=await api('otpStart',{login:lgin});cf.hidden=false;err.hidden=false;err.style.color='var(--muted)';err.textContent='Code sent to WhatsApp'+(r.last4?' ending '+r.last4:'')+'. Type it above. It works for 5 minutes.';bt.disabled=false;bt.textContent='Sign in with code';setTimeout(()=>$('#lgC')?.focus(),30);return}
   bt.textContent='Signing in…';const r=await api('otpLogin',{login:lgin,code});window._lastPw='';TOKEN=r.token;try{localStorage.setItem('rugs-token',TOKEN)}catch(e){logErr(e)}await enterApp(r);toast('Signed in as '+r.me.name)}
   catch(e){err.hidden=false;err.style.color='';err.textContent=e.message;bt.disabled=false;bt.textContent=cf.hidden?'Sign in':'Sign in with code'}return}`);
rep(`['lgE','lgP'].forEach(id=>$('#'+id)`, `['lgE','lgP','lgC'].forEach(id=>$('#'+id)`);
fs.writeFileSync(f, s);
console.log("patched .tmp/email.html");
