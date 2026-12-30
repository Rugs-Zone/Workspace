/* 30 Dec 2026 click speed 7: when the server does not accept an Archive / Junk / Delete / Move (no connection, 5xx or 4xx), the mail is put back where it was, the move's history line
   is dropped, and a message says what happened and why. Only moves made since the last good save are touched; other changes keep their old retry behaviour.
   Run: node server/patch-click-speed-7.js  (works on .tmp/email.html) */
const fs=require('fs'),p=require('path').join(__dirname,'..','.tmp','email.html');let s=fs.readFileSync(p,'utf8');
function rep(a,b){const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw new Error('anchor not unique/found: '+a.slice(0,70));s=s.replace(a,()=>b)}
if(s.indexOf('__clickspeed7')<0){
rep("/*__clickspeed1*/function rzFastDrop(",
"/*__clickspeed7*/const __mvPend={};function rzMovePend(t,from,prev,hl){try{__mvPend[t.id]={from,prev,hl,to:t.folder}}catch(e){logErr(e)}}\n"+
"function rzMoveBack(mv,e){const ids=Object.keys(mv||{});if(!ids.length)return;let n=0,to='';\n ids.forEach(id=>{const t=T_(id),r=mv[id];if(!t||!r||t.folder!==r.to)return;t.folder=r.from;t.prev=r.prev;if(t.hist&&t.hist.length>r.hl)t.hist.length=r.hl;n++;to=r.to});\n if(!n)return;const why=(e&&e.message)||'no connection',nm=({deleted:'deleted',junk:'moved to Junk',archive:'archived'})[to]||('moved to '+to);\n setTimeout(()=>{try{toast('Not '+nm+': the server did not accept it ('+why+'). '+n+' mail'+(n===1?' is':'s are')+' back where '+(n===1?'it was':'they were')+'.');render()}catch(x){logErr(x)}},0)}\n/*__clickspeed1*/function rzFastDrop(");
rep("ts.forEach(t=>{t.prev=t.folder;t.folder=to;hist(t,'n',","ts.forEach(t=>{const _f=t.folder,_p=t.prev,_hl=(t.hist||[]).length;t.prev=t.folder;t.folder=to;rzMovePend(t,_f,_p,_hl);hist(t,'n',");
rep("const from=t.folder,pv=t.prev;t.prev=from;t.folder=to;hist(t,'n',","const from=t.folder,pv=t.prev;t.prev=from;t.folder=to;rzMovePend(t,from,pv,(t.hist||[]).length);hist(t,'n',");
rep("function flushNow(){const ch=[],undo=[];","function flushNow(){const ch=[],undo=[],mv={};");
rep("undo.push({id:t.id,was:metaSaved[t.id],now:j,hn:t._hn||0});","undo.push({id:t.id,was:metaSaved[t.id],now:j,hn:t._hn||0});if(__mvPend[t.id]){mv[t.id]=__mvPend[t.id];delete __mvPend[t.id]}");
rep(".catch(e=>{/* __speed5: not saved = still pending",".catch(e=>{try{rzMoveBack(mv,e)}catch(x){logErr(x)}/* __speed5: not saved = still pending");
fs.writeFileSync(p,s);console.log('patched')}else console.log('already')
