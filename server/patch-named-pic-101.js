// 24 Dec 2026, bug 101: a picture's name anywhere in the mail counted as "drawn in the mail", so the file was hidden.
// node server/mailapp-b64.js decode && node server/patch-named-pic-101.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-11"; let s = fs.readFileSync(F, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
if (s.includes("__pic101")) { console.log("already done"); process.exit(0); }
const i = s.indexOf("function bodyUsesAtt(m,a){"), j = s.indexOf("/* { show: the files", i); if (i < 0 || j < 0 || j - i > 700) throw new Error("not found");
s = s.slice(0, i) + String.raw`function bodyUsesAtt(m,a){
 try{const h=String((m&&(m.raw||m.html))||'');if(!h)return false;
  if(a.cid&&h.toLowerCase().indexOf(String(a.cid).toLowerCase())>=0)return true;
  const nm=String(a.name||'');if(!nm)return false;
  /* __pic101: only what a picture points at - never the words of the mail */
  const refs=h.match(/(?:\bsrc|data-rmcid)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)|url\([^)]*\)|\[cid:[^\]]*\]/gi)||[];
  return refs.some(x=>x.indexOf(nm)>=0||x.indexOf(encodeURIComponent(nm))>=0)}catch(e){return false}}
` + s.slice(j);
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, crlf ? s.replace(/\n/g, "\r\n") : s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
