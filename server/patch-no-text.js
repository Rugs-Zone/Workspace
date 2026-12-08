// 7 Dec 2026: a mail with no words (only a picture, link or file) showed "(no text)". Now: words from the mail's html if the
// plain body is empty; else "(picture / file only)" when it has files or a picture; else "(no text)".
const fs=require('fs');const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
const OLD="${esc(pvClean(m.body).slice(0,140))||(m.light?'Click to read this mail':'(no text)')}";
const NEW="${esc(pvClean(m.body||String(m.html||'').replace(/<(style|script)[\\s\\S]*?<\\/\\1>/gi,' ').replace(/<[^>]*>/g,' ')).slice(0,140))||(m.light?'Click to read this mail':((m.files&&m.files.length)||/<img/i.test(m.html||'')?'(picture / file only - no words)':'(no text)'))}";
if(s.includes(NEW)){console.log('already patched');process.exit(0)}
if(!s.includes(OLD)){console.log('OLD not found');process.exit(1)}
s=s.replace(OLD,()=>NEW);
s=s.replace(/const APP_BUILD='2026-12-07-9'/,"const APP_BUILD='2026-12-07-10'");
fs.writeFileSync(f,s);console.log('patched');
