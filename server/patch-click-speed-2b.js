/* 30 Dec 2026 click speed 2b: the "skip the redraw when nothing changed" memory (fastdraw, listKey36) is taken AFTER the draw, because drawing resets the page size
   (so the second half of a folder switch is really drawn, and no redraw is wrongly skipped).  Run: node server/patch-click-speed-2b.js  (works on .tmp/email.html) */
const fs=require('fs'),p=require('path').join(__dirname,'..','.tmp','email.html');let s=fs.readFileSync(p,'utf8');
function rep(a,b){const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw new Error('anchor not unique/found: '+a.slice(0,60));s=s.replace(a,()=>b)}
if(s.indexOf('__clickspeed2b')<0){
rep("var r=_rl.apply(this,arguments);\n  try{lk=k;lastBox=","var r=_rl.apply(this,arguments);\n  try{lk=listKey36()/*__clickspeed2b*/;lastBox=");
fs.writeFileSync(p,s);console.log('patched')}else console.log('already')
