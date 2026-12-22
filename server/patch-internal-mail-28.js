// 22 Dec 2026 bug #28: internal mail could leave as ordinary email - through Send later, and through a saved draft (it reopened as a normal New mail).
// Now: no Send later in the internal window, the draft remembers it is internal (im:1) and reopens as internal, and the normal send code refuses that window.
// node server/mailapp-b64.js decode && node server/patch-internal-mail-28.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-22-3"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__im28")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
/* safety stop, first line of the normal send code (Send later ends here too) */
rep("q('[data-send]').onclick=()=>{const toRaw=", "q('[data-send]').onclick=()=>{if(isImWin()){toast('Not sent - internal mail stays inside Rugs Zone. Press Send to send it there');return}\n  const toRaw=");
rep("function compose(o){const t=o.t;", "/* __im28: is the open window an internal mail? */\nfunction isImWin(){return !!document.querySelector('#layer .dlg[data-im]')}\nfunction compose(o){const t=o.t;");
/* drafts remember it */
rep("const d={to:q('#ct').value,sub:s,body:b,html:html(),at:Date.now()};", "const d={to:q('#ct').value,sub:s,body:b,html:html(),at:Date.now()};if(isImWin())d.im=1;");
rep("html:cleanHTML(ed.innerHTML),at:Date.now(),auto:true};", "html:cleanHTML(ed.innerHTML),at:Date.now(),auto:true};if(isImWin())d.im=1;");
rep("const x=S.drafts[+d.draft];compose(", "const x=S.drafts[+d.draft];if(x.im){window.rzInternalMail(x,+d.draft);return}compose(");
/* the internal window */
rep("window.rzInternalMail=function(){\n try{compose({})}catch(e){toast('Could not open the window');return}\n",
`window.rzInternalMail=function(dr,ix){
 var o=dr?{to:dr.to,sub:dr.sub,body:dr.body,html:dr.html,draft:ix}:{};
 try{compose(o)}catch(e){toast('Could not open the window');return}
 /* marked at once, so there is no moment in which it is a normal mail */
 var d0=document.querySelector('#layer .dlg');if(d0){d0.setAttribute('data-im','1');d0._imO=o;var lt=d0.querySelector('#cLater');if(lt)lt.remove()}
`);
rep("cb.setAttribute('data-imclr','1');cb.innerHTML='<br>'}};", "cb.setAttribute('data-imclr','1');cb.innerHTML=dr?(dr.html||esc(dr.body||'').replace(/\\n/g,'<br>')||'<br>'):'<br>'}};   /* a draft gets its own text back, without a signature */");
/* a sent internal mail leaves Drafts, like a normal one */
rep(".then(function(){busy=false;L.innerHTML='';toast('Sent');", ".then(function(){busy=false;var o=dl._imO;if(o&&o.did){DRAFT_GONE.add(o.did);S.drafts=S.drafts.filter(function(x){return x.id!==o.did});save()}L.innerHTML='';toast('Sent');");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'"); fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
