// 23 Dec 2026, bug 18: after Switch ID (or another sign-in in the same window) the previous user's read marks stayed.
// node server/mailapp-b64.js decode && node server/patch-reads-switch-18.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-9"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__own18")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("function one(t){if(!t||t._local)return;", `/* __own18: marks belong to one sign-in. When it changes, forget them (and anything not sent yet) and fetch the new ones */
var OWNER=null;function own(){var tk=typeof TOKEN==='undefined'?'':TOKEN;if(OWNER===tk)return;var first=OWNER===null;OWNER=tk;if(first)return;
 R={};B=0;READY=false;SINCE=0;FRESH={};Q={};clearTimeout(qT);
 try{(S.threads||[]).forEach(function(t){if(t._su!==undefined)t.unread=t._su;delete t._su;delete t._mu})}catch(e){logErr(e)}
 if(tk)setTimeout(load,300)}
function one(t){if(!t||t._local)return;`);
rep("function all(){try{", "function all(){own();try{");
rep("var _api=api;api=async function(action,p){var r=await _api.apply(this,arguments);\n try{", "var _api=api;api=async function(action,p){own();var tk=OWNER;var r=await _api.apply(this,arguments);\n own();if(tk===OWNER)try{");
rep("if(typeof TOKEN==='undefined'||!TOKEN)return;\n try{var j=await _api('myReads',{since:SINCE});if(!j||!j.ok)return;", "if(typeof TOKEN==='undefined'||!TOKEN)return;own();var tk=OWNER;\n try{var j=await _api('myReads',{since:SINCE});own();if(tk!==OWNER||!j||!j.ok)return;");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
