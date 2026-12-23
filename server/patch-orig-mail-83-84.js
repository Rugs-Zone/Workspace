// 24 Dec 2026, bugs 83 and 84: Forward as attachment and "Save this mail as a file" rebuilt the mail from what was on the
// screen, so files (and sometimes pictures, tables, text) were missing. Now the original is read from Gmail.
// node server/mailapp-b64.js decode && node server/patch-orig-mail-83-84.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", G = "server/local-server/rugs-mail.bundle.mjs", B = "2026-12-24-1"; let s = fs.readFileSync(F, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
if (s.includes("__orig83")) console.log("app already done"); else {
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
const a = s.indexOf("function fwdAsAtt(t,want){"), z = s.indexOf("/* 28 Nov 2026: who a reply goes to.", a); if (a < 0 || z < 0) throw new Error("fwdAsAtt not found");
s = s.slice(0, a) + `/* __orig83: the original mail from Gmail, with everything in it. null = could not be read. */
function rzOrig(t,m){if(!m||!m.gid||!LIVE)return Promise.resolve(null);
 return api('rawMail',{mailbox:t.box,gmailId:m.gid}).then(r=>{if(!r||!r.raw)return null;const x=String(r.raw).replace(/-/g,'+').replace(/_/g,'/');return b64Bytes(x+'==='.slice((x.length+3)%4))}).catch(e=>{logErr(e,'rawMail');return null})}
const rzHasFiles=m=>!!((m.atts&&m.atts.length)||(m.files&&m.files.length));
function fwdAsAtt(t,want){
 if(!t||!(t.msgs||[]).length){toast('Nothing to forward yet');return}
 let m=t.msgs[t.msgs.length-1];
 if(want){m=t.msgs.find(x=>x===want||(!!want.gid&&x.gid===want.gid));
  if(!m){toast('That mail is no longer here - nothing was attached');return}}
 const name=((cleanSub(t.sub)||'mail').replace(/[\\\\/:*?"<>|]+/g,' ').trim().slice(0,60)||'mail')+'.eml';
 toast('Getting the original mail…');
 rzOrig(t,m).then(u8=>{
  if(document.querySelector('#layer .dlg')){toast('Another window is open - nothing was attached. Try again.');return}
  if(!u8&&rzHasFiles(m)){toast('The original mail could not be fetched - nothing was attached. Try again.');return}
  if(!u8&&m.light&&m.gid){toast('The full mail could not be loaded - nothing was attached. Try again.');return}
  let f;
  try{f=new File([u8||emlText(t,m)],name,{type:'message/rfc822'})}
  catch(e){toast('This browser cannot build the .eml file');return}
  compose({t,fwd:true,asAtt:true,to:'',sub:'Fwd: '+(cleanSub(t.sub)||'(no subject)'),files:[f]})})}
` + s.slice(z);
const w = s.indexOf("const _faFoc=fwdAsAtt;\nfwdAsAtt=function(t){"), w2 = s.indexOf("}catch(e){logErr(e)}", s.indexOf("return}\n", w));
if (w < 0 || w2 < 0) throw new Error("clicked-mail wrapper not found");
s = s.slice(0, w) + "const _faFoc=fwdAsAtt;\nfwdAsAtt=function(t){\n try{\n  const mi=focusMi(t);\n  if(!arguments[1]&&mi!=null&&mi<(t.msgs||[]).length-1)return _faFoc.call(this,t,t.msgs[mi]);\n " + s.slice(w2);
rep("ready(t,m,function(){var file;try{file=mk(t,m)}catch(x){logErr(x);toast('Could not make the file');return}\n",
    "ready(t,m,function(){toast('Getting the original mail…');rzOrig(t,m).then(function(u8){var file;\n  if(!u8&&rzHasFiles(m)){toast('The original mail could not be fetched - nothing was saved. Try again.');return}\n  try{file=u8?new File([u8],fname(t,m),{type:'message/rfc822'}):mk(t,m)}catch(x){logErr(x);toast('Could not make the file');return}\n");
rep("try{cfSync(inp);cfRender(L)}catch(x){logErr(x)}toast('Attached '+file.name)},400)})},true);", "try{cfSync(inp);cfRender(L)}catch(x){logErr(x)}toast('Attached '+file.name)},400)})})},true);");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, crlf ? s.replace(/\n/g, "\r\n") : s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B); }
let g = fs.readFileSync(G, "utf8");
if (!g.includes('case "rawMail"')) { const nl = g.includes("\r\n") ? "\r\n" : "\n", a = '    case "inlineImg": {';
  if (g.split(a).length !== 2) throw new Error("server: not found");
  g = g.replace(a, () => ['    case "rawMail": {   /* bugs 83/84: the original mail, same access rule as its pictures and files */', '      if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(p.gmailId || ""))) throw new E("Which mail?", 400);', '      await needBox(u, p.mailbox, "view");', '      const tok = await gToken(p.mailbox, READ);', '      const m = await gmail(tok, `messages/${p.gmailId}?format=raw`);', '      if (!m?.raw) throw new E("Gmail did not send the mail - try again");', '      if (m.raw.length > 48 * 1024 * 1024) throw new E("This mail is too big - open it in Gmail");', '      return { raw: m.raw };', '    }', a].join(nl));
  fs.writeFileSync(G, g); fs.writeFileSync("server/local-server/version.txt", "2026-12-24-a"); console.log("patched server 2026-12-24-a"); }
