// Text/HTML files are shown as plain text (never run); no script links in sheets. Safe to run twice.
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__prevsafe')){console.log('already');process.exit(0)}
const rep=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a);s=s.replace(a,()=>b)};
rep(`can?'<iframe src="'+url+'" title="'+esc(file.name)+'"></iframe>':`,`can&&/pdf/.test(ty)?'<iframe src="'+url+'" title="'+esc(file.name)+'"></iframe>':can?'<pre class="cfvoffice cfvtext" style="padding:16px;white-space:pre-wrap;display:block"></pre>':`);
rep("if(isPdf&&!off){","/* __prevsafe */const tx=ov.querySelector('.cfvtext');if(tx)file.slice(0,200000).text().then(s=>{tx.textContent=s});\n if(isPdf&&!off){");
rep("el.querySelector('.ofx-sheet').innerHTML=XLSX.utils.sheet_to_html(wb.Sheets[wb.SheetNames[i]]);","el.querySelector('.ofx-sheet').innerHTML=XLSX.utils.sheet_to_html(wb.Sheets[wb.SheetNames[i]]);el.querySelectorAll('.ofx-sheet a[href]').forEach(a=>{if(!/^(https?|mailto):/i.test(a.getAttribute('href')))a.removeAttribute('href');else{a.target='_blank';a.rel='noopener'}});");
rep("APP_BUILD='2026-12-08-25'","APP_BUILD='2026-12-08-26'");
fs.writeFileSync(f,s);console.log('ok')
