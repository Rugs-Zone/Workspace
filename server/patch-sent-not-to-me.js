const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__sentnottome')){console.log('already');process.exit(0)}
const blk=`<script>/* __sentnottome:start 8 Dec 2026 - a mail a colleague wrote TO ME is not in MY Sent (Vinay -> Shubham) */
(function(){
var _s=sentByUs;
sentByUs=function(m,t){
 var r=_s(m,t);
 try{
  if(!r||!m||m.by===ME||!view||view.type!=='box'||view.folder!=='sent')return r;
  var w=null;try{w=sentWho(m,t)}catch(e){logErr(e)}
  if(w&&w===ME)return r;                         /* I wrote it */
  var mine=(typeof myAddrs==='function'?myAddrs():[]).map(function(a){return String(a).toLowerCase()});
  if(!mine.length)return r;
  var to=(String(m.to||'').toLowerCase().match(/[^\\s<>"',;:]+@[^\\s<>"',;:]+/g)||[]);
  if(to.some(function(a){return mine.indexOf(a)>=0}))return false;   /* it came TO me: Inbox, not Sent */
 }catch(e){logErr(e)}
 return r};
try{window.sentByUs=sentByUs}catch(e){logErr(e)}
})();
/* __sentnottome:end */</script>`;
fs.writeFileSync(f,s+'\n'+blk);console.log('ok');
