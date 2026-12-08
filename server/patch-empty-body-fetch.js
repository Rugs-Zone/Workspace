const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__emptybodyfetch')){console.log('already');process.exit(0)}
const blk=`<script>/* __emptybodyfetch:start 8 Dec 2026 - a mail stored with no words is read from Gmail when its conversation is open */
setInterval(function(){try{
 var t=openId&&T_(openId);if(!t||!t.msgs||document.hidden)return;
 var need=t.msgs.filter(function(m){return m&&m.gid&&!m.light&&!m.loading&&!m.__ebf&&!String(m.body||'').trim()&&!String(m.raw||'').trim()&&!(m.files&&m.files.length)});
 if(!need.length)return;
 need.forEach(function(m){m.__ebf=1;m.light=true;m.full=false;try{delete RAWC[m.gid]}catch(_){}});
 openLight(t,need).then(function(){need.forEach(function(m){if(!String(m.body||'').trim()&&!String(m.raw||'').trim()){m.light=false;m.body='(No words came back for this mail. Gmail shows it - open it there, or press Reload mail in the Rugs Email menu.)';try{redrawRead(t)}catch(e){logErr(e)}}})});
}catch(e){logErr(e)}},2500);
/* __emptybodyfetch:end */</script>`;
fs.writeFileSync(f,s+'\n'+blk);console.log('ok');
