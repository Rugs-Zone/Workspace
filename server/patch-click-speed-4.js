/* 30 Dec 2026 click speed 4: the side rail and the folder list are rebuilt only when their HTML really changed (a folder switch changes only the highlighted button).
   Run: node server/patch-click-speed-4.js  (works on .tmp/email.html) */
const fs=require('fs'),p=require('path').join(__dirname,'..','.tmp','email.html');let s=fs.readFileSync(p,'utf8');
function rep(a,b){const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw new Error('anchor not unique/found: '+a.slice(0,60));s=s.replace(a,()=>b)}
if(s.indexOf('__clickspeed4')<0){
rep("$('#rail').innerHTML=items.map(b).join('');$('#mobnav').innerHTML=items.filter(i=>['dash','mail','assign','tasks','contacts','people'].includes(i[0])).map(b).join('')}",
"/*__clickspeed4*/{const a1=items.map(b).join(''),a2=items.filter(i=>['dash','mail','assign','tasks','contacts','people'].includes(i[0])).map(b).join(''),r=$('#rail'),m=$('#mobnav');if(r.__rzh!==a1||!r.firstChild){r.innerHTML=a1;r.__rzh=a1}if(m.__rzh!==a2||!m.firstChild){m.innerHTML=a2;m.__rzh=a2}}}");
rep(" $('#folders').innerHTML=h}\nconst inScope=",
" {const f=$('#folders');if(f.__rzh!==h||!f.firstChild){f.innerHTML=h;f.__rzh=h}}}\nconst inScope=");
fs.writeFileSync(p,s);console.log('patched')}else console.log('already')
