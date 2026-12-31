/* #134: the startup copy (IndexedDB) kept every message's full HTML. It now keeps only the preview
   (text up to 4000 characters) like the memory cleanup does; pending/failed/unsaved mail is kept whole. Run on .tmp/email.html */
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__start134')){console.log('already');process.exit(0)}
const a="msgs:x.msgs.map(m=>({...m,raw:'',full:false,body:String(m.body||'').slice(0,4000)}))}));";
if(!s.includes(a))throw new Error('anchor not found');
const b="msgs:x.msgs.map(m=>{/* __start134: keep pending/failed/unsaved mail whole, everything else as a preview only */if(typeof memHoldMsg==='function'&&memHoldMsg(m))return {...m,raw:''};const c={...m,raw:'',full:false,body:String(m.body||'').slice(0,4000)};delete c.html;return c})}));";
s=s.replace(a,b);fs.writeFileSync(f,s);console.log('patched');
