// 7 Dec 2026: R8m - "my team member" = same team OR has access to this team's mailbox (Abhishek works in Jagjit's mailbox).
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
const a="return !!p&&p.dept===team&&p.active!==false&&p.role!=='Admin';";
const b="return !!p&&p.active!==false&&p.role!=='Admin'&&(p.dept===team||!!(p.access&&p.access[team]));   /* __r8macc 7 Dec 2026 */";
if(s.includes('__r8macc')){console.log('already patched');process.exit(0)}
if(s.split(a).length!==2)throw new Error('anchor not found once');
s=s.replace(a,b).replace("const APP_BUILD='2026-12-07-1';","const APP_BUILD='2026-12-07-2';");
fs.writeFileSync(f,s);console.log('patched');
