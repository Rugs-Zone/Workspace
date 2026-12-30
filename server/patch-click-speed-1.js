/* 30 Dec 2026 click speed 1: Archive / Junk / Delete / Move take the row off the screen at once; the full redraw of the screen comes a moment later.
   Data and server calls are unchanged (the same save()/liveFlush as before). Run: node server/patch-click-speed-1.js  (works on .tmp/email.html) */
const fs=require('fs'),p=require('path').join(__dirname,'..','.tmp','email.html');let s=fs.readFileSync(p,'utf8');
function rep(a,b){const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw new Error('anchor not unique/found: '+a.slice(0,60));s=s.replace(a,()=>b)}
if(s.indexOf('__clickspeed1')<0){
rep("function undoToast(msg,undo){","/*__clickspeed1*/function rzFastDrop(ids){try{const L=document.querySelector('.list .msgs');if(!L)return;(ids||[]).forEach(id=>{const q=String(id).replace(/[^A-Za-z0-9_:.-]/g,'');if(q)L.querySelectorAll('.m[data-open=\"'+q+'\"]').forEach(r=>r.remove())})}catch(e){logErr(e)}}\nlet __rzRT=0;function rzRenderSoon(){if(__rzRT)return;__rzRT=setTimeout(()=>{__rzRT=0;try{render()}catch(e){logErr(e)}},60)}\nfunction undoToast(msg,undo){");
rep("save();SEL.clear();if(openId&&ts.some(t=>t.id===openId))openId=null;render();","save();rzFastDrop(ts.map(t=>t.id));SEL.clear();if(openId&&ts.some(t=>t.id===openId))openId=null;rzRenderSoon();");
rep("save();openId=nx?nx.id:null;render();if(to==='deleted'){toast('Deleted');return}","save();rzFastDrop([t.id]);openId=nx?nx.id:null;rzRenderSoon();if(to==='deleted'){toast('Deleted');return}");
fs.writeFileSync(p,s);console.log('patched')}else console.log('already')
