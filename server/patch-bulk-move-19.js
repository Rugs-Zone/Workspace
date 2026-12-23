// 23 Dec 2026, bug 19: moving many mails redrew once per mail, and folder moves beyond 6000 were silently dropped.
// node server/mailapp-b64.js decode && node server/patch-bulk-move-19.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", G = "server/local-server/rugs-mail.bundle.mjs", B = "2026-12-23-10"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__bulk19")) console.log("app already done"); else {
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("var _sv=0;function pfPut(map){var ks=Object.keys(map);if(ks.length>6000)ks.slice(0,ks.length-6000).forEach(function(k){delete map[k]});\n  S.prefs",
    "var _sv=0;function pfPut(map){/* __bulk19: nothing is dropped; the server says so if the settings ever get too large */\n  S.prefs");
rep("function pfMove(t,mi,to){var map=Object.assign({},PF()),ms=mailsOf(t,mi),was=ms.map(function(m){var k=key(t,m);return [k,map[k]]});\n  ms.forEach(function(m){var k=key(t,m);if(to==='inbox')delete map[k];else map[k]=to});pfPut(map);\n  if(openId===t.id&&to!=='inbox')openId=null;render();return was}",
    "function pfSet(map,t,mi,to){var ms=mailsOf(t,mi),was=ms.map(function(m){var k=key(t,m);return [k,map[k]]});\n  ms.forEach(function(m){var k=key(t,m);if(to==='inbox')delete map[k];else map[k]=to});\n  if(openId===t.id&&to!=='inbox')openId=null;return was}\n function pfMove(t,mi,to){var map=Object.assign({},PF()),was=pfSet(map,t,mi,to);pfPut(map);render();return was}");
rep("var ids=[].concat(Array.from(SEL)),was=[],n=0,shared=[];", "var ids=[].concat(Array.from(SEL)),was=[],n=0,shared=[],map=Object.assign({},PF());");
rep("was=was.concat(pfMove(t,mi,to));n+=", "was=was.concat(pfSet(map,t,mi,to));n+=");
rep("if(to==='inbox'&&t.folder!=='inbox')shared.push(id)});\n", "if(to==='inbox'&&t.folder!=='inbox')shared.push(id)});\n   if(was.length)pfPut(map);\n");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B); }
let g = fs.readFileSync(G, "utf8");
if (g.includes("length > 200000) throw new E(\"Your settings")) { g = g.replace("length > 200000) throw new E(\"Your settings", "length > 1500000) throw new E(\"Your settings"); fs.writeFileSync(G, g); fs.writeFileSync("server/local-server/version.txt", "2026-12-23-g"); console.log("patched server 2026-12-23-g"); }
