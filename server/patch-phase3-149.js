/* Phase 3 #149: the net light said green "measured" with no measurement. With no figures it now goes green only if a mail check worked in the last 3 minutes, else grey "Net checking". */
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__ph3-149')){console.log('already');process.exit(0)}
const a=" if(window.RZ_SLOW)mid=1;\n var why=bits.length?bits.join(' · '):'measured from this page';";
if(!s.includes(a))throw new Error('anchor 149');
s=s.replace(a," if(window.RZ_SLOW)mid=1;\n /* __ph3-149 */var fresh=false;try{fresh=!!(S&&S.lastSync&&Date.now()-S.lastSync<180000)}catch(e){fresh=false}\n if(!bits.length&&!mid&&!fresh)return{l:'grey',t:'Net checking',why:'No measurement yet - this turns green after the next successful mail check.'};\n var why=bits.length?bits.join(' · '):'last mail check worked';");
const c=".stnet.green{color:#1a7f37}";if(!s.includes(c))throw new Error('css');
s=s.replace(c,c+".stnet.grey{color:#6b7280}");
fs.writeFileSync(f,s);console.log('patched');
