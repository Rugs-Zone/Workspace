/* 30 Dec 2026 click speed 5 (disk): the small settings/drafts copy in localStorage is written once, 0.8 s after the last change, and at once when the tab is hidden or closed
   (before: one write per click). The data format is unchanged. Run: node server/patch-click-speed-5.js  (works on .tmp/email.html) */
const fs=require('fs'),p=require('path').join(__dirname,'..','.tmp','email.html');let s=fs.readFileSync(p,'utf8');
function rep(a,b){const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw new Error('anchor not unique/found: '+a.slice(0,60));s=s.replace(a,()=>b)}
if(s.indexOf('__clickspeed5')<0){
rep("const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({ui:S.ui,drafts:S.drafts,notifs:(S.notifs||[]).slice(0,50),contactEdits:S.contactEdits}))}catch(e){logErr(e)}if(window.__liveReady)liveFlush()};",
"/*__clickspeed5*/const rzSaveNow=()=>{if(window.__rzSaveT){clearTimeout(window.__rzSaveT);window.__rzSaveT=0}try{localStorage.setItem(KEY,JSON.stringify({ui:S.ui,drafts:S.drafts,notifs:(S.notifs||[]).slice(0,50),contactEdits:S.contactEdits}))}catch(e){logErr(e)}};\nconst save=()=>{if(!window.__rzSaveT)window.__rzSaveT=setTimeout(rzSaveNow,800);if(window.__liveReady)liveFlush()};\n['pagehide','beforeunload'].forEach(ev=>addEventListener(ev,()=>{if(window.__rzSaveT)rzSaveNow()}));document.addEventListener('visibilitychange',()=>{if(document.hidden&&window.__rzSaveT)rzSaveNow()});");
fs.writeFileSync(p,s);console.log('patched')}else console.log('already')
