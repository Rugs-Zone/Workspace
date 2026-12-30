/* 30 Dec 2026 click speed 3: Send closes the window first; the screen redraw that follows a Send click comes ~60 ms later (what is sent is unchanged).
   Run: node server/patch-click-speed-3.js  (works on .tmp/email.html) */
const fs=require('fs'),p=require('path').join(__dirname,'..','.tmp','email.html');let s=fs.readFileSync(p,'utf8');
function rep(a,b){const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw new Error('anchor not unique/found: '+a.slice(0,60));s=s.replace(a,()=>b)}
if(s.indexOf('__clickspeed3')<0){
rep("/* __rowmail:end */</script>","/*__clickspeed3*/(function(){try{const _r=render;let on=0;render=function(){if(on){rzRenderSoon();return}return _r.apply(this,arguments)};\ndocument.addEventListener('click',e=>{try{if(e.target&&e.target.closest&&e.target.closest('#layer [data-send]')){on=1;setTimeout(()=>{on=0},0)}}catch(x){logErr(x)}},true)}catch(e){logErr(e)}})();\n/* __rowmail:end */</script>");
fs.writeFileSync(p,s);console.log('patched')}else console.log('already')
