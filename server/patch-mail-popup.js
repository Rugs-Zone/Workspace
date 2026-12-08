const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__mailpopup')){console.log('already');process.exit(0)}
s+=`\n<script>/* __mailpopup:start 8 Dec 2026: Outlook-style small card at the bottom right when new mail arrives or a mail is given to me */
(function(){
 var st=document.createElement('style');st.textContent=
 '#mpop{position:fixed;right:16px;bottom:44px;z-index:9000;display:flex;flex-direction:column;gap:10px;width:360px;max-width:calc(100vw - 32px);box-sizing:border-box}'+
 '#mpop *{box-sizing:border-box}'+
 '#mpop .mp{position:relative;display:block;width:100%;background:#fff;color:#1b1a19;border:1px solid #d6d3d1;border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.28);padding:12px 40px 8px 12px;font:13px/1.4 inherit;cursor:pointer;text-align:left;overflow:hidden;animation:mpin .22s ease-out}'+
 '@keyframes mpin{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}@media(prefers-reduced-motion:reduce){#mpop .mp{animation:none}#mpop .mpb{display:none}}'+
 '#mpop .mp:focus-visible{outline:2px solid #0f6cbd;outline-offset:2px}'+
 '#mpop .mh{display:flex;align-items:center;gap:6px;margin-bottom:6px}#mpop .mk{font-size:11.5px;font-weight:800;color:#fff;background:#ff5a0a;border-radius:99px;padding:2px 9px}#mpop .mk.g{background:#0f6cbd}'+
 '#mpop .mr{display:flex;gap:10px;align-items:flex-start}#mpop .av{flex:0 0 auto;width:34px;height:34px;border-radius:50%;background:#1f5fa8;color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}'+
 '#mpop .tx{min-width:0;flex:1}#mpop .mf{display:block;font-weight:800;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
 '#mpop .ms{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;color:#111}#mpop .mb{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:#4a4745;font-size:12.5px;margin-top:2px}'+
 '#mpop .mx{position:absolute;top:8px;right:8px;width:30px;height:30px;border:0;border-radius:50%;background:#f1efed;color:#222;font-size:18px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}#mpop .mx:hover,#mpop .mx:focus-visible{background:#e0ddda;outline:2px solid #0f6cbd}'+
 '#mpop .ft{display:flex;gap:14px;margin-top:8px;padding-top:6px;border-top:1px solid #ece9e7}#mpop .ft span{font-size:12px;font-weight:700;color:#0f5aa8;cursor:pointer;padding:2px 0}#mpop .ft span:hover{text-decoration:underline}'+
 '#mpop .mpb{position:absolute;left:0;bottom:0;height:3px;background:#ff5a0a;width:100%;transform-origin:left;animation:mpbar 9s linear forwards}@keyframes mpbar{to{transform:scaleX(0)}}'+
 '#mpop .mp:hover .mpb{animation-play-state:paused}'+
 '@media(max-width:700px){#mpop{bottom:64px;right:10px;width:calc(100vw - 20px)}}'+
 '[data-theme=dark] #mpop .mp,.dark #mpop .mp{background:#2b2a29;color:#f2eeeb;border-color:#555}[data-theme=dark] #mpop .ms,.dark #mpop .ms{color:#fff}[data-theme=dark] #mpop .mb,.dark #mpop .mb{color:#ccc}[data-theme=dark] #mpop .mx,.dark #mpop .mx{background:#444;color:#fff}[data-theme=dark] #mpop .ft,.dark #mpop .ft{border-color:#444}[data-theme=dark] #mpop .ft span,.dark #mpop .ft span{color:#9cc9ff}';
 document.head.appendChild(st);
 var lastAct=0;['click','keydown'].forEach(function(e){document.addEventListener(e,function(){lastAct=Date.now()},true)});
 function box(){var b=document.getElementById('mpop');if(!b){b=document.createElement('div');b.id='mpop';b.setAttribute('role','status');b.setAttribute('aria-live','polite');document.body.appendChild(b)}return b}
 function clean(x){x=String(x||'');try{if(typeof pvClean==='function')x=pvClean(x)}catch(e){logErr(e)}return x.replace(/\\s+/g,' ').trim().slice(0,160)}
 window.mailPopup=function(t,why){try{
  if(!t||typeof S==='undefined')return;try{if(Number(localStorage.getItem('rz-popup-mute')||0)>Date.now())return}catch(x){logErr(x)}var b=box();
  var old=b.querySelector('[data-pid="'+String(t.id).replace(/"/g,'')+'"]');if(old)old.remove();
  var m=(t.msgs&&t.msgs[t.msgs.length-1])||{};
  var nm=String(m.from||t.from||'').split(' <')[0].replace(/["']/g,'').trim()||'?';
  var el=document.createElement('div');el.className='mp';el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('data-pid',String(t.id));
  el.innerHTML='<div class="mh"><span class="mk'+(why==='New mail'?'':' g')+'">'+esc(why||'New mail')+'</span></div><div class="mr"><div class="av" aria-hidden="true">'+esc(nm.charAt(0).toUpperCase())+'</div><div class="tx"><span class="mf">'+esc(nm)+'</span><span class="ms">'+esc(typeof cleanSub==='function'?cleanSub(t.sub):t.sub)+'</span><span class="mb">'+esc(clean(m.body||t.pre||''))+'</span></div></div><button class="mx" aria-label="Close this alert" title="Close" type="button">\u00d7</button><div class="ft"><span data-a="hide">Hide all</span><span data-a="mute">Mute for 1 hour</span></div><div class="mpb"></div>';
  var timer;function kill(){clearTimeout(timer);el.remove()}
  function arm(){clearTimeout(timer);timer=setTimeout(kill,9000)}
  el.addEventListener('mouseenter',function(){clearTimeout(timer)});el.addEventListener('mouseleave',arm);
  el.querySelector('.mx').addEventListener('click',function(e){e.stopPropagation();kill()});
  el.querySelector('[data-a=hide]').addEventListener('click',function(e){e.stopPropagation();b.innerHTML=''});
  el.querySelector('[data-a=mute]').addEventListener('click',function(e){e.stopPropagation();try{localStorage.setItem('rz-popup-mute',String(Date.now()+3600000))}catch(x){logErr(x)}b.innerHTML='';try{toast('New-mail cards muted for 1 hour')}catch(x){logErr(x)}});
  function open(){try{app='mail';openId=t.id;render()}catch(e){logErr(e)}kill()}
  el.addEventListener('click',open);el.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}else if(e.key==='Escape')kill()});
  b.appendChild(el);while(b.children.length>3)b.firstChild.remove();arm();
 }catch(e){logErr(e)}};
 /* new mail: wrap the existing desktop-alert hook that poll() already calls with the list of fresh conversations */
 var _dn=window.deskNotify;
 deskNotify=function(fresh){try{
   var mine=(fresh||[]).filter(function(t){return (!t.owner||t.owner===ME)&&t.status!=='done'&&(!t.folder||t.folder==='inbox')});
   mine.slice(0,3).forEach(function(t){mailPopup(t,'New mail')});
   if(mine.length>3){var b=box();var e=document.createElement('div');e.className='mp';e.innerHTML='<span class="mk">New mail</span><b>+ '+(mine.length-3)+' more new mails</b>';b.appendChild(e);setTimeout(function(){e.remove()},7000)}
  }catch(e){logErr(e)}
  return _dn&&_dn.apply(this,arguments)};
 /* a mail given to me by somebody else (checked every 5 s, quiet on the first look and when I did it myself) */
 var mineSet=null;
 setInterval(function(){try{
   if(typeof S==='undefined'||!S.threads||!window.__liveReady||typeof ME==='undefined')return;
   var now=new Set();S.threads.forEach(function(t){if(t.owner===ME)now.add(t.id)});
   if(mineSet===null){mineSet=now;return}
   if(Date.now()-lastAct>3000){now.forEach(function(id){if(!mineSet.has(id)){var t=S.threads.filter(function(x){return x.id===id})[0];if(t&&t.status!=='done')mailPopup(t,'Given to you')}})}
   mineSet=now}catch(e){logErr(e)}},5000);
})();
/* __mailpopup:end */</script>\n`;
fs.writeFileSync(f,s);console.log('patched');
