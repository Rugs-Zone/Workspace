// Files page: open inside the app, no signature pictures. Safe to run twice.
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__filesopen')){console.log('already');process.exit(0)}
const rep=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a);s=s.replace(a,()=>b)};
rep("const fs=(m.files&&m.files.length?m.files:(m.atts||[])).filter(x=>x&&x.name&&!(/^image\\//i.test(x.mime||'')&&(x.size||0)<40000));","const fs=attSplit(m).show.filter(x=>x&&x.name&&!/^(ATT\\d+|image\\d{3})\\.(png|jpe?g|gif)$/i.test(x.name)&&!(/^image\\//i.test(x.mime||'')&&(x.size||0)<40000));/* __filesopen */");
rep('${f.link?`<a class="btn" href="${esc(f.link)}" target="_blank" rel="noopener">Open in Drive ↗</a>`:\'\'}','${f.m.gid?`<button class="btn" data-fprev="${esc(f.name)}" data-pbox="${esc(f.t.box)}" data-gid="${esc(f.m.gid)}">Open file</button>`:f.link?`<a class="btn" href="${esc(f.link)}" target="_blank" rel="noopener">Open in Drive ↗</a>`:\'\'}');
rep("APP_BUILD='2026-12-08-23'","APP_BUILD='2026-12-08-24'");
s+="\n<script>document.addEventListener('click',function(e){var b=e.target.closest('[data-fprev]');if(b)previewAtt(b.dataset.pbox,b.dataset.gid,b.dataset.fprev)});</script>";
fs.writeFileSync(f,s);console.log('ok')
