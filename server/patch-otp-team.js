// 8 Dec 2026 (Priyanshu's choice): login-code mails open for the mailbox team. Password mails stay locked. Safe to run twice.
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__otpteam')){console.log('already');process.exit(0)}
const rep=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a);s=s.split(a).join(b)};
rep("const isPrivate=t=>/login code|otp|password/i.test(t.sub);","/* __otpteam */const isPrivate=t=>/password/i.test(t.sub)&&!/one[- ]?time pass ?(word|code)/i.test(t.sub);");
rep("' Private — login code'","' Private — password mail'");
rep("This email holds a login code. Rugs Email keeps it hidden","This is a password email. Rugs Email keeps it hidden");
rep("APP_BUILD='2026-12-08-26'","APP_BUILD='2026-12-08-27'");
fs.writeFileSync(f,s);console.log('ok')
