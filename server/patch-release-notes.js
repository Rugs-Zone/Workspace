// 7 Dec 2026: release-notes pop-up with progress bar. Shows 2 h after RN.at, once per person. window.rzReleaseNotes(true) = preview now.
const fs=require('fs'),f='.tmp/email.html';let s=fs.readFileSync(f,'utf8');
const RN=JSON.parse(fs.readFileSync('docs/RELEASE-NOTES.json','utf8'));
const AT=process.env.RN_AT||'2026-12-07T08:30:00Z'; /* 2:00 pm IST today; shows 2 days, once a day */ // set to the real publish time when shipping
if(!s.includes('__relnotes:start')){
const blk=`<script>/* __relnotes:start */(function(){
var RN=${JSON.stringify(RN)};RN.at=${JSON.stringify(AT)};
function esc(x){return String(x).replace(/[&<>]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;'}[c]})}
function seenKey(){return 'rz-rn-'+RN.id+'-'+(typeof ME!=='undefined'?ME:'x')+'-'+new Date().toDateString()}
function show(force){
 if(document.getElementById('rnpop'))return;
 var d=RN.fixed.length,t=d+RN.fixing.length,pc=Math.round(d*100/t);
 var sc=document.createElement('div');sc.className='scrim';sc.id='rnpop';sc.setAttribute('role','presentation');
 sc.innerHTML='<div class="dlg" role="dialog" aria-modal="true" aria-label="'+esc(RN.title)+'" style="max-width:460px;width:92vw;padding:18px">'
 +'<h3 style="margin:0 0 6px">'+esc(RN.title)+'</h3>'
 +'<div style="font-size:13px;margin-bottom:4px"><b>'+pc+'% done</b> ('+d+' of '+t+' items)</div>'
 +'<div style="font-size:12.5px;margin-bottom:6px">Technical score: <b>'+RN.score.last+'%</b> ('+esc(RN.score.lastLabel)+') &middot; daily: '+RN.score.daily.map(function(x){return esc(x.d)+' <b>'+x.pct+'%</b>'}).join(' &rarr; ')+'</div><div style="height:10px;background:#e1e1e1;border-radius:6px;overflow:hidden;margin-bottom:12px"><div style="height:100%;width:'+pc+'%;background:#0F6CBD"></div></div>'
 +'<div style="font-weight:700;font-size:13px;margin:6px 0 2px">&#10003; Fixed</div><ul style="margin:0 0 8px 18px;padding:0;font-size:13px;line-height:1.5">'+RN.fixed.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>'
 +'<div style="font-weight:700;font-size:13px;margin:6px 0 2px">&#9881; Still being fixed</div><ul style="margin:0 0 12px 18px;padding:0;font-size:13px;line-height:1.5">'+RN.fixing.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>'
 +'<div style="font-weight:700;font-size:13px;margin:6px 0 2px">&#9733; What you can do</div><ul style="margin:0 0 12px 18px;padding:0;font-size:13px;line-height:1.5">'+RN.guide.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>'
 +'<div style="text-align:right"><button class="btn pri" id="rnok" style="min-height:40px">OK, got it</button></div></div>';
 document.body.appendChild(sc);
 function close(){if(!force){try{localStorage.setItem(seenKey(),'1')}catch(e){}}sc.remove()}
 document.getElementById('rnok').onclick=close;sc.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
 document.getElementById('rnok').focus();
}
function check(){try{var t0=Date.parse(RN.at);if(Date.now()<t0||Date.now()>t0+172800000)return;if(localStorage.getItem(seenKey()))return;if(typeof ME==='undefined'||!ME)return;show(false)}catch(e){}}
window.rzReleaseNotes=function(preview){show(!!preview)};
setInterval(check,60000);setTimeout(check,8000);
})();/* __relnotes:end */</script>`;
s=s.replace(/\s*$/,'')+'\n'+blk+'\n';}
s=s.replace(/const APP_BUILD='[^']*'/,"const APP_BUILD='2026-12-07-3'");
fs.writeFileSync(f,s);console.log('ok');
