// 8 Dec 2026 (Priyanshu confirmed "yes unlock"): no mail is locked any more. Run after patch-otp-team.js. Safe to run twice.
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__unlockall')){console.log('already');process.exit(0)}
const a=/\/\* __otpteam \*\/const isPrivate=t=>[^\n]*;/;if(!a.test(s))throw new Error('missing isPrivate');
s=s.replace(a,'/* __otpteam __unlockall */const isPrivate=t=>false;').replace("APP_BUILD='2026-12-08-27'","APP_BUILD='2026-12-08-28'");
fs.writeFileSync(f,s);console.log('ok')
