// Every attachment opens inside Rugs Email (one viewer). Safe to run twice.
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__viewall')){console.log('already');process.exit(0)}
const rep=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a);s=s.replace(a,()=>b)};
rep("if(emlIs(name,mime)&&gid)el.addEventListener(","if(gid)el.addEventListener(");
rep("if(k==='open'&&a.link){window.open","if(k==='open'&&a.link&&!a.gid){window.open");
rep("APP_BUILD='2026-12-08-22'","APP_BUILD='2026-12-08-23'");
s+=`
<script>/* __viewall 8 Dec 2026 */
(function(){
var T={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',bmp:'image/bmp',svg:'image/svg+xml',txt:'text/plain',log:'text/plain',csv:'text/csv',json:'application/json',xml:'text/plain',ics:'text/plain',vcf:'text/plain',html:'text/plain',htm:'text/plain',mp4:'video/mp4',webm:'video/webm',mov:'video/mp4',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4'};
previewAtt=function(box,gid,name){toast('Opening '+name+'...');
 attBytes(box,gid,name).then(function(r){var x=ofxExt(name);cfView(new File([r.u8],name,{type:T[x]||r.mime||'application/octet-stream'}))}).catch(function(e){toast(e.message)})};
var _v=cfView;
cfView=function(file){var x=ofxExt(file.name),media=/^(video|audio)\\//.test(file.type||'');
 _v(file);if(!media&&x!=='zip')return;
 var ov=[].slice.call(document.querySelectorAll('.cfview')).pop(),body=ov&&ov.querySelector('.cfvbody');if(!body)return;
 if(media){var m=document.createElement(file.type.slice(0,5)==='video'?'video':'audio');m.controls=true;m.src=URL.createObjectURL(file);m.style.maxWidth=m.style.maxHeight='100%';body.replaceChildren(m);return}
 loadJS(OFX.jszip).then(function(){return JSZip.loadAsync(file)}).then(function(z){var d=document.createElement('div');d.className='cfvoffice';d.style.padding='16px';
  var h=document.createElement('b');h.textContent='Files inside (click to open)';d.appendChild(h);
  Object.keys(z.files).filter(function(n){return !z.files[n].dir}).slice(0,500).forEach(function(n){var b=document.createElement('button');b.type='button';b.className='btn';b.style.marginTop='6px';b.textContent=n;
   b.onclick=function(){z.files[n].async('uint8array').then(function(u){var s=n.split('/').pop();cfView(new File([u],s,{type:T[ofxExt(s)]||'application/octet-stream'}))}).catch(function(){toast('This file is locked or damaged')})};d.appendChild(b)});
  body.replaceChildren(d)}).catch(function(e){logErr(e);toast('This zip cannot be read')})};
})();
</script>`;
fs.writeFileSync(f,s);console.log('ok')
