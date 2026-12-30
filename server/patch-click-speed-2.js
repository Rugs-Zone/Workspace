/* 30 Dec 2026 click speed 2: a folder switch / search draws the first 25 conversations at once, the rest of the page a moment later (same rows in the end).
   Run: node server/patch-click-speed-2.js  (works on .tmp/email.html) */
const fs=require('fs'),p=require('path').join(__dirname,'..','.tmp','email.html');let s=fs.readFileSync(p,'utf8');
function rep(a,b){const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw new Error('anchor not unique/found: '+a.slice(0,60));s=s.replace(a,()=>b)}
if(s.indexOf('__clickspeed2')<0){
rep("if(k!==_capKey){_capKey=k;_cap=LIST_PAGE}return Math.min(n,_cap)}",
"if(k!==_capKey){_capKey=k;_cap=LIST_PAGE;/*__clickspeed2*/if(n>FIRST_PAGE+10&&LIST_PAGE>FIRST_PAGE&&!window.__rzFullList){_cap=FIRST_PAGE;clearTimeout(window.__rzFillT);window.__rzFillT=setTimeout(()=>{window.__rzFillT=0;if(_capKey===k&&_cap<LIST_PAGE){_cap=LIST_PAGE;try{renderListKeep()}catch(e){logErr(e)}}},450)}}return Math.min(n,_cap)}");
rep("const LIST_PAGE=window.LITE?40:window.SLOW_PC?60:150;","const LIST_PAGE=window.LITE?40:window.SLOW_PC?60:150;const FIRST_PAGE=25;");
fs.writeFileSync(p,s);console.log('patched')}else console.log('already')
