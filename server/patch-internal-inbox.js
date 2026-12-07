// 7 Dec 2026: internal mails also show as coloured rows in the SAME Inbox / Sent list.
const fs=require('fs');const f='../.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(!s.includes('__intmail2:start')){
const blk=`<script>/* __intmail2:start */(function(){
function inj(){try{
 var m=document.querySelector('.list .msgs');if(!m||typeof app==='undefined'||app!=='mail'||!view||view.type!=='box')return;
 var old=m.querySelectorAll('.imrow');for(var i=0;i<old.length;i++)old[i].remove();
 if(view.folder!=='inbox'&&view.folder!=='sent')return;
 if(!window.__imThreads)return;var T=window.__imThreads(),h='';
 T.forEach(function(t){var mine=t.a.some(function(x){return x.from_id==ME}),inc=t.a.some(function(x){return x.from_id!=ME});
  if(view.folder==='inbox'?!inc:!mine)return;var un=t.a.some(function(x){return !x.seen}),l=t.last;
  h+='<div class="imrow" data-imt="'+t.id+'" tabindex="0" role="button" style="cursor:pointer;padding:10px 12px;border-left:5px solid #7b3fbf;background:#f3ecfb;border-bottom:1px solid #e1d6f0;'+(un?'font-weight:800':'')+'"><div style="display:flex;justify-content:space-between;gap:8px"><span>'+esc(window.__imName(l.from_id))+' <span style="background:#7b3fbf;color:#fff;border-radius:4px;padding:1px 6px;font-size:12px;font-weight:600">\\u2709 Internal</span></span><span style="font-size:12px;color:#5b3f86">'+esc(window.__imFmt(l.at))+'</span></div><div style="font-size:13.5px">'+esc(t.a[0].subject||'')+'</div><div style="font-size:12.5px;color:#5b3f86;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(String(l.body||'').replace(/\\s+/g,' ').slice(0,140))+'</div></div>'});
 if(h)m.insertAdjacentHTML('afterbegin',h);
}catch(e){}}
var _rl=renderList;renderList=function(){var r=_rl.apply(this,arguments);inj();return r};
document.addEventListener('click',function(e){var r=e.target.closest&&e.target.closest('.imrow');if(r){e.stopPropagation();window.__imOpen(r.dataset.imt)}},true);
document.addEventListener('keydown',function(e){if(e.key==='Enter'){var r=e.target.closest&&e.target.closest('.imrow');if(r)window.__imOpen(r.dataset.imt)}});
window.__imInj=inj;
})();/* __intmail2:end */</script>`;
s=s.replace(/\s*$/,'')+'\n'+blk+'\n';
// hooks inside the first block
const rep=(a,b)=>{const c=s.split(a).length-1;if(c!==1)throw new Error('expected 1 of '+a.slice(0,50)+' got '+c);s=s.replace(a,b)};
rep("window.rzInternalMail=function(){load(panel)};","window.rzInternalMail=function(){load(panel)};window.__imThreads=threads;window.__imName=nm;window.__imFmt=fmt;window.__imOpen=function(id){openThread(id)};");
rep("function upBadge(){","function upBadge(){if(window.__imInj)window.__imInj();");
rep("sc.querySelector('#imb').onclick=function(){panel()};","sc.querySelector('#imb').onclick=function(){sc.remove()};");
}
s=s.replace(/const APP_BUILD='[^']*'/,"const APP_BUILD='2026-12-07-7'");
fs.writeFileSync(f,s);console.log('ok');
