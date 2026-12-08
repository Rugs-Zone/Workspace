// Signature pictures (inline, in the mail text) are not attachments. Safe to run twice.
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__signotatt')){console.log('already');process.exit(0)}
const rep=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a);s=s.split(a).join(b)};
rep("(inline&&small)||(small&&SIG_NAME","(inline&&small)||(inline&&(a.size||0)<150*1024)||(inline&&SIG_NAME.test(String(a.name||''))&&(a.size||0)<500*1024)/* __signotatt */||(small&&SIG_NAME");
rep("(m.atts||[]).filter(x=>!(/^image\\//i.test(x.mime||'')&&(x.size||0)<40000)).length):0;","(m.atts||[]).length):0;");
rep("const n=m?((m.files&&m.files.filter(x=>x.name).length)||(m.atts||[]).length):0;","const n=m?attSplit(m).show.length:0;");
s=s.replace("APP_BUILD='2026-12-08-21'","APP_BUILD='2026-12-08-22'");
fs.writeFileSync(f,s);console.log('ok')
