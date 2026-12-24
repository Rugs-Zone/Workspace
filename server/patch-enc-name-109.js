// 24 Dec 2026, bug 109: names written as filename*=UTF-8''... (or in numbered pieces) were not read.
// node server/mailapp-b64.js decode && node server/patch-enc-name-109.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-10"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__name109")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 60)); s = s.replace(a, () => b); };
rep("const reEsc=s=>String(s).replace(", String.raw`/* __name109: a file name in the encoded form (RFC 2231), whole or in numbered pieces */
function hdrName(v,k){
 v=String(v||'');let cs='',out='',enc=false;
 const one=new RegExp('(?:^|;)\\s*'+k+'\\*(?:(\\d+)(\\*)?)?\\s*=\\s*("[^"]*"|[^;]*)','gi'),parts=[];let m;
 while((m=one.exec(v)))parts.push({n:+(m[1]||0),enc:m[1]===undefined||!!m[2],v:m[3].trim().replace(/^"|"$/g,'')});
 if(!parts.length)return '';
 parts.sort((a,b)=>a.n-b.n).forEach((p,i)=>{let t=p.v;
  if(p.enc){enc=true;if(!i){const q=t.match(/^([^']*)'[^']*'([\s\S]*)$/);if(q){cs=q[1];t=q[2]}}
   t=t.replace(/%([0-9A-Fa-f]{2})/g,(x,h)=>String.fromCharCode(parseInt(h,16)))}
  out+=t});
 return enc?mimeText(out,cs):out}
const reEsc=s=>String(s).replace(`);
rep("name:hdrWord(hdrPar(h['content-disposition'],'filename')||hdrPar(ct,'name')),",
    "name:hdrName(h['content-disposition'],'filename')||hdrName(ct,'name')||hdrWord(hdrPar(h['content-disposition'],'filename')||hdrPar(ct,'name')),");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
