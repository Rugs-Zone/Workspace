/* Phase 3 #162: ticking ONE mail of a conversation that shows as several rows ticked all of its rows.
   A row now looks at which mail(s) of the conversation were ticked (the same SMI record the move uses). Run on .tmp/email.html */
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__ph3-162')){console.log('already');process.exit(0)}
const r1="const _rowS=rowHTML;rowHTML=function(t){const h=_rowS(t);return h.replace(/<div draggable=\"true\" class=\"m /,`<div draggable=\"true\" class=\"m ${SEL.has(t.id)?'msel-on ':''}`).replace(/(<div draggable=\"true\" class=\"m [^>]*>)/,`$1<label class=\"msel\" title=\"Select\"><input type=\"checkbox\" data-msel=\"${t.id}\" ${SEL.has(t.id)?'checked':''} aria-label=\"Select this mail\"></label>`)};";
if(!s.includes(r1))throw new Error('anchor 162a');
const n1="/* __ph3-162 */function rzRowOn(has,id,mi){if(!has)return false;if(mi==null||mi==='')return true;var m=window.rzSMI?window.rzSMI()[id]:null;if(!m||m['*'])return true;return !!m[mi]}\nconst _rowS=rowHTML;rowHTML=function(t){const h=_rowS(t),on=rzRowOn(SEL.has(t.id),t.id,t&&t._one?t._mi:null);return h.replace(/<div draggable=\"true\" class=\"m /,`<div draggable=\"true\" class=\"m ${on?'msel-on ':''}`).replace(/(<div draggable=\"true\" class=\"m [^>]*>)/,`$1<label class=\"msel\" title=\"Select\"><input type=\"checkbox\" data-msel=\"${t.id}\" ${on?'checked':''} aria-label=\"Select this mail\"></label>`)};";
s=s.replace(r1,n1);
const r2="const on=SEL.has(c.dataset.msel);c.checked=on;const r=c.closest('.m');";
if(!s.includes(r2))throw new Error('anchor 162b');
s=s.replace(r2,"const r=c.closest('.m'),on=rzRowOn(SEL.has(c.dataset.msel),c.dataset.msel,r&&r.getAttribute('data-mi'));c.checked=on;");
const r3="var SMI={};window.addEventListener('change'";
if(!s.includes(r3))throw new Error('anchor 162c');
s=s.replace(r3,"var SMI={};window.rzSMI=function(){return SMI};window.addEventListener('change'");
fs.writeFileSync(f,s);console.log('patched');
