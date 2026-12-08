// 8 Dec 2026: a mail sent from Rugs Email could be stored with NO text (when Gmail could not be read right after sending):
// the fallback saved only p.text, which the app never sends. Now it saves the words of p.html and a snippet.
// App side: a folded mail whose stored text is empty says "Click to read this mail" (it opens live from Gmail), not "(no text)".
const fs=require('fs');
const B='server/local-server/rugs-mail.bundle.mjs';let b=fs.readFileSync(B,'utf8');
const O='body_text: String(p.text || "").slice(0, 8e3), body_html: "", sent_at:';
const N='body_text: (String(p.text || "").trim() || String(p.html || "").replace(/<(style|script)[\\s\\S]*?<\\/\\1>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/\\s+/g, " ").trim()).slice(0, 8e3), snippet: String(p.text || p.html || "").replace(/<(style|script)[\\s\\S]*?<\\/\\1>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/\\s+/g, " ").trim().slice(0, 200), body_html: "", sent_at:';
if(b.includes(N))console.log('bundle already patched');else if(!b.includes(O)){console.log('bundle OLD not found');process.exit(1)}else{b=b.replace(O,()=>N);fs.writeFileSync(B,b);console.log('bundle patched')}
const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
const A="'(picture / file only - no words)':'(no text)'";
if(s.includes(A)){s=s.replace(A,()=>"'(picture / file only - no words)':'Click to read this mail'");
 s=s.replace(/APP_BUILD='(2026-12-08)-(\d+)'/,(m,d,n)=>"APP_BUILD='"+d+"-"+(+n+1)+"'");fs.writeFileSync(f,s);console.log('app patched')}else console.log('app already patched or not found');
