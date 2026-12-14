/* patch-sent-safe.js - 14 Dec 2026 (scorecard: Sent / sending keeps breaking)
 * After Gmail accepted a mail, the app reloads the list. If THAT reload failed (server busy right after an
 * update, a 502, a cut-off answer) the error fell into the send's own catch and the mail - already sent -
 * was marked "Not sent" with Try again. Now a reload error after a good send is only logged and retried;
 * the mail stays sent. Usage: node server/patch-sent-safe.js [file]. Safe to run twice. */
const fs = require("fs");
const F = process.argv[2] || require("path").join(__dirname, "..", ".tmp", "email.html");
let h = fs.readFileSync(F, "utf8");
if (h.includes("__sentsafe")) { console.log("patch-sent-safe: already applied"); process.exit(0); }
const OLD = "if(isNew){S.threads=S.threads.filter(x=>x!==t);await loadList(false);const nid=boxDept()[box.toLowerCase()]+':'+r.threadId;if(openId===localId)openId=nid}else await loadList(false);render()})";
const NEW = "/*__sentsafe*/const nid=isNew?boxDept()[box.toLowerCase()]+':'+r.threadId:'';const swap=()=>{if(isNew){S.threads=S.threads.filter(x=>x!==t);if(openId===localId)openId=nid}};"
  + "try{await loadList(false);swap()}catch(e){logErr(e,'list after send');setTimeout(()=>{loadList(false).then(()=>{swap();render()}).catch(er=>logErr(er,'list after send 2'))},8000)}render()})";
if (h.split(OLD).length !== 2) throw new Error("send block not found exactly once");
h = h.replace(OLD, NEW);
fs.writeFileSync(F, h);
console.log("patch-sent-safe: a list reload error after a good send no longer marks the mail Not sent");
