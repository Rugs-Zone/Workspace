// 8 Dec 2026: (1) "New internal mail" opens the SAME window as New mail (To / Subject / editor / Send / Discard / Pop out);
// Send goes through imSend (Rugs Zone only, never Gmail). (2) Team Pulse owner list = Jatin, Ashish, Shubham only.
const fs=require('fs');const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
const BLOCK=`<script>/* __imcompose:start 8 Dec 2026 - see server/patch-im-compose.js */
(function(){
var PULSE=/^(jatin|ashish|shubham)\\b/i;
try{var _tp=teamPeople;teamPeople=function(did){var a=_tp.apply(this,arguments);try{var d=dept(did);if(d&&/pulse/i.test(d.name||''))return a.filter(function(p){return PULSE.test(String(p.name||'').trim())})}catch(e){}return a}}catch(e){}
function resolve(txt){var out=[],bad=[];String(txt||'').split(/[,;\\n]+/).forEach(function(raw){
 var v=raw.replace(/<([^>]*)>/,' $1 ').replace(/\\s+/g,' ').trim().toLowerCase();if(!v)return;
 var em=(v.match(/[^\\s]+@[^\\s]+/)||[''])[0];
 var hit=PEOPLE.filter(function(p){if(p.active===false||p.id===ME)return false;var n=String(p.name||'').toLowerCase(),e=String(p.email||p.login||'').toLowerCase();
  return (em&&e&&e===em)||n===v||(!em&&n.indexOf(v)===0)||(!em&&e&&e.split('@')[0]===v)});
 if(hit.length>=1){if(out.indexOf(hit[0].id)<0)out.push(hit[0].id)}else bad.push(raw.trim())});
 return {ids:out,bad:bad}}
window.rzInternalMail=function(){
 try{compose({})}catch(e){toast('Could not open the window');return}
 var go=function(){var L=document.querySelector('#layer'),dl=L&&L.querySelector('.dlg');if(!dl||!L.querySelector('#cb'))return;
  dl.setAttribute('data-im','1');var h=dl.querySelector('header h3');if(h)h.textContent='New internal mail \\u00b7 Rugs Zone people only';
  ['#cf','#cc','#cai'].forEach(function(q){var e=L.querySelector(q);var r=e&&(e.closest('.fld')||e.closest('.ai'));if(r)r.style.display='none'});
  var ct=L.querySelector('#ct');if(ct){ct.placeholder='Type a Rugs Zone person\\u2019s name';ct.setAttribute('data-imto','1')}
  var cb=L.querySelector('#cb');if(cb&&!cb.getAttribute('data-imclr')){cb.setAttribute('data-imclr','1');cb.innerHTML='<br>'}};
 [0,120,500,1200].forEach(function(ms){setTimeout(go,ms)});
 setTimeout(function(){var t=document.querySelector('#layer #ct');if(t)t.focus()},200)};
var busy=false;
document.addEventListener('click',function(e){
 var b=e.target&&e.target.closest&&e.target.closest('#layer .olk-send,#layer [data-send]');if(!b)return;
 var L=document.querySelector('#layer'),dl=L&&L.querySelector('.dlg[data-im]');if(!dl)return;
 e.preventDefault();e.stopImmediatePropagation();if(busy)return;
 var to=resolve((L.querySelector('#ct')||{}).value);
 if(!to.ids.length){toast(to.bad.length?'Not a Rugs Zone person: '+to.bad.join(', '):'Type who to send it to');return}
 if(to.bad.length){toast('Not a Rugs Zone person: '+to.bad.join(', '));return}
 var body=((L.querySelector('#cb')||{}).innerText||'').trim();
 if(!body){toast('Write a message first');return}
 busy=true;b.disabled=true;
 api('imSend',{to:to.ids,subject:((L.querySelector('#cs')||{}).value||'').slice(0,200),body:body,threadId:null})
 .then(function(){busy=false;L.innerHTML='';toast('Sent');try{if(window.__imLoad)window.__imLoad()}catch(e){}})
 .catch(function(er){busy=false;b.disabled=false;toast(er.message||'Not sent')})},true);
})();/* __imcompose:end */</script>`;
const a=s.indexOf('<script>/* __imcompose:start'),z=s.indexOf('/* __imcompose:end */</script>');
if(a>=0&&z>a)s=s.slice(0,a)+BLOCK+s.slice(z+'/* __imcompose:end */</script>'.length);else s=s+'\n'+BLOCK+'\n';
const m=s.match(/APP_BUILD='(2026-12-08)-(\d+)'/);
if(m)s=s.replace(m[0],"APP_BUILD='2026-12-08-"+(+m[2]+1)+"'");else s=s.replace(/APP_BUILD='[^']*'/,"APP_BUILD='2026-12-08-1'");
fs.writeFileSync(f,s);console.log('patched');
