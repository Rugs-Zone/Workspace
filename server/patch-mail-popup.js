const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__mailpopup')){console.log('already');process.exit(0)}
s+=`\n<script>/* __mailpopup:start 8 Dec 2026: Outlook-style small card at the bottom right when new mail arrives or a mail is given to me */
(function(){
 var st=document.createElement('style');st.textContent='#mpop{position:fixed;right:14px;bottom:44px;z-index:9000;display:flex;flex-direction:column;gap:8px;width:340px;max-width:calc(100vw - 28px)}'+
 '#mpop .mp{background:#fff;color:#1b1a19;border:1px solid #c8c6c4;border-left:4px solid #ff5a0a;border-radius:6px;box-shadow:0 6px 20px rgba(0,0,0,.28);padding:10px 30px 10px 12px;font:13px/1.35 inherit;cursor:pointer;position:relative;text-align:left;width:100%;display:block}'+
 '#mpop .mp:focus-visible{outline:2px solid #0f6cbd;outline-offset:2px}#mpop .mp b{display:block;font-size:13px}#mpop .mp .mk{font-size:12px;color:#8a3b00;font-weight:700}'+
 '#mpop .mp .ms{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}#mpop .mp .mb{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:#444;font-size:12.5px}'+
 '#mpop .mx{position:absolute;top:4px;right:4px;width:26px;height:26px;border:0;background:transparent;font-size:16px;cursor:pointer;color:#444;border-radius:4px}#mpop .mx:hover{background:#eee}'+
 '@media(max-width:700px){#mpop{bottom:64px}}[data-theme=dark] #mpop .mp,.dark #mpop .mp{background:#2b2a29;color:#f2eeeb;border-color:#555}[data-theme=dark] #mpop .mp .mb,.dark #mpop .mp .mb{color:#ccc}[data-theme=dark] #mpop .mp .mk,.dark #mpop .mp .mk{color:#ffb27d}[data-theme=dark] #mpop .mx,.dark #mpop .mx{color:#ddd}';
 document.head.appendChild(st);
 var lastAct=0;['click','keydown'].forEach(function(e){document.addEventListener(e,function(){lastAct=Date.now()},true)});
 function box(){var b=document.getElementById('mpop');if(!b){b=document.createElement('div');b.id='mpop';b.setAttribute('role','status');b.setAttribute('aria-live','polite');document.body.appendChild(b)}return b}
 function clean(x){x=String(x||'');try{if(typeof pvClean==='function')x=pvClean(x)}catch(e){logErr(e)}return x.replace(/\\s+/g,' ').trim().slice(0,160)}
 window.mailPopup=function(t,why){try{
  if(!t||typeof S==='undefined')return;var b=box();
  var old=b.querySelector('[data-pid="'+String(t.id).replace(/"/g,'')+'"]');if(old)old.remove();
  var m=(t.msgs&&t.msgs[t.msgs.length-1])||{};
  var el=document.createElement('div');el.className='mp';el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('data-pid',String(t.id));
  el.innerHTML='<span class="mk">'+esc(why||'New mail')+'</span><b>'+esc(String(m.from||t.from||'').split(' <')[0])+'</b><span class="ms">'+esc(typeof cleanSub==='function'?cleanSub(t.sub):t.sub)+'</span><span class="mb">'+esc(clean(m.body||t.pre||''))+'</span><button class="mx" aria-label="Close" type="button">×</button>';
  var timer;function kill(){clearTimeout(timer);el.remove()}
  function arm(){clearTimeout(timer);timer=setTimeout(kill,9000)}
  el.addEventListener('mouseenter',function(){clearTimeout(timer)});el.addEventListener('mouseleave',arm);
  el.querySelector('.mx').addEventListener('click',function(e){e.stopPropagation();kill()});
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
