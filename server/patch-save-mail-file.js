const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__savemailfile')){console.log('already');process.exit(0)}
const blk=`<script>/* __savemailfile:start 8 Dec 2026 - save one mail as .eml and attach it to a new mail */
(function(){
var PEND2=null;
function b64(str){var u=new TextEncoder().encode(str),bin='',i;for(i=0;i<u.length;i+=0x8000)bin+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(bin)}
function wrap(x){return x.replace(/.{1,76}/g,'$&\\r\\n').replace(/\\r\\n$/,'')}
function hd(v){v=String(v||'').replace(/[\\r\\n]+/g,' ');return /^[\\x20-\\x7e]*$/.test(v)?v:'=?UTF-8?B?'+b64(v)+'?='}
function addr(name,em){em=String(em||'').trim();name=String(name||'').replace(/["\\r\\n]/g,'');if(!em)return name;return name&&name!==em?hd(name)+' <'+em+'>':em}
function esc2(x){return String(x||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function build(t,m){
 var html=m.raw||'<pre style="white-space:pre-wrap;font-family:inherit">'+esc2(m.body)+'</pre>';
 var text=String(m.body||'').trim()||html.replace(/<[^>]+>/g,' ');
 var bd='=_rz_'+Date.now().toString(36),subj=String(t.sub||'(no subject)');
 var L=['From: '+addr(m.from,m.email),'To: '+hd(m.to||''),m.cc?'Cc: '+hd(m.cc):null,'Date: '+new Date(m.at).toUTCString().replace('GMT','+0000'),'Subject: '+hd(subj),'MIME-Version: 1.0','X-Saved-From: Rugs Email','Content-Type: multipart/alternative; boundary="'+bd+'"','',
 '--'+bd,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(b64(text)),
 '--'+bd,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(b64('<html><head><meta charset="utf-8"></head><body>'+html+'</body></html>')),'--'+bd+'--',''].filter(function(x){return x!==null});
 return L.join('\\r\\n')}
function fname(t,m){var d=new Date(m.at),p=function(n){return String(n).padStart(2,'0')};return (String(t.sub||'mail').replace(/^(re|fwd?):\\s*/ig,'').replace(/[^\\w\\- ]+/g,'').trim().slice(0,50)||'mail')+' '+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'.eml'}
function mk(t,m){return new File([build(t,m)],fname(t,m),{type:'message/rfc822'})}
function ready(t,m,go){
 if(m.light&&typeof openLight==='function'){toast('Getting the full mail...');try{openLight(t,[m])}catch(e){logErr(e)}var n=0,iv=setInterval(function(){n++;if(!m.light||n>40){clearInterval(iv);if(m.light){toast('Could not read this mail yet - try again');return}go()}},500);return}
 go()}
document.addEventListener('click',function(e){var b=e.target.closest('[data-olkmore]');if(!b)return;
 var art=b.closest('article.mail');var t=openId&&T_(openId);PEND2=null;if(!art||!t)return;
 var mi=+String(art.id||'').split('-').pop();var m=t.msgs[mi];if(!m)return;PEND2={t:t,m:m};
 setTimeout(function(){var mn=document.querySelector('.cmenu');if(!mn||mn.querySelector('[data-cm="savemail"]'))return;
  [['savemail','\\u{1F4BE} Save this mail as a file (.eml)','Downloads this one mail as a file that opens in Outlook, like Save As'],['attmail','\\u{1F4CE} Attach this mail to a new mail','Starts a new mail with this mail attached as a file (proof)']].forEach(function(a){
   var bt=document.createElement('button');bt.type='button';bt.setAttribute('role','menuitem');bt.dataset.cm=a[0];bt.textContent=a[1];bt.title=a[2];mn.insertBefore(bt,mn.firstChild)})},0)},true);
document.addEventListener('click',function(e){var b=e.target.closest('[data-cm="savemail"],[data-cm="attmail"]');if(!b)return;
 e.preventDefault();var p=PEND2;PEND2=null;try{cmClose()}catch(x){logErr(x)}if(!p)return;var t=p.t,m=p.m,att=b.dataset.cm==='attmail';
 ready(t,m,function(){var file;try{file=mk(t,m)}catch(x){logErr(x);toast('Could not make the file');return}
  if(!att){var a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},4000);toast('Saved '+file.name);return}
  compose({sub:'Proof - '+String(t.sub||'')});
  setTimeout(function(){var L=document.querySelector('#layer'),inp=L&&L.querySelector('#cat');if(!inp){toast('Open New mail and press Save again');return}
   if(!inp._olkOn&&typeof cfSetup==='function'){try{cfSetup()}catch(x){logErr(x)}}
   if(!inp._olk)inp._olk=[...(inp.files||[])];inp._olk.push(file);try{cfSync(inp);cfRender(L)}catch(x){logErr(x)}toast('Attached '+file.name)},400)})},true);
})();
/* __savemailfile:end */</script>`;
s=s+'\n'+blk;fs.writeFileSync(f,s);console.log('ok');
