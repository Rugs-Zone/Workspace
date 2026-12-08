// Focused / Other: force the list to be drawn again (the speed cache was skipping it). Safe to run twice.
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('function redo()')){console.log('already');process.exit(0)}
const rep=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a);s=s.replace(a,()=>b)};
rep("function chips(){","function redo(){var m=document.querySelector('.list .msgs');if(m)m.innerHTML=''}\nfunction chips(){");
rep("localStorage.setItem(TK,FOC)}catch(x){logErr(x)}try{render()}","localStorage.setItem(TK,FOC)}catch(x){logErr(x)}redo();try{render()}");
rep("localStorage.setItem(TK,'all')}catch(x){logErr(x)}}},true);","localStorage.setItem(TK,'all')}catch(x){logErr(x)}redo()}},true);");
rep("'Other':'Focused'))}catch(x){logErr(x)}try{render()}","'Other':'Focused'))}catch(x){logErr(x)}redo();try{render()}");
rep("function btn(){var bar","var _rlF=renderList;renderList=function(){var r=_rlF.apply(this,arguments);try{chips()}catch(e){logErr(e)}return r};\nfunction btn(){var bar");
rep("APP_BUILD='2026-12-08-24'","APP_BUILD='2026-12-08-25'");
fs.writeFileSync(f,s);console.log('ok')
