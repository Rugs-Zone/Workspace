/* patch-poll-speed.js - 16 Dec 2026 (__pollspeed). PC health: "Response.json.then @10445" froze 4-core PCs 0.6-8 s on
   the 30-second mail check (Gulab 39 s / 15 min, Ashish 31 s, Viney 10 s). Measured with server/perf-poll.mjs: after
   every check that brought ANY change in the shared mailbox, the whole screen (list, folder counts, top bar) was worked
   out again - also when the change was a colleague's private mail this person cannot see (R3).
   (1) The check now redraws (and dings) only when a changed conversation is visible to me before or after (seeMine),
       or is the one open on my screen. Otherwise (a colleague's private mail, new or changed) nothing on my screen can differ, so nothing is drawn.
       Managers / admins see all team mail, so for them it draws as before.
   (2) isOtp (two long regexes, ~8,000 calls a draw) remembers its answer per subject + preview text.
   No rule, no data, nothing sent. Run: node server/mailapp-b64.js decode; node server/patch-poll-speed.js; encode. */
const fs = require("fs"), p = require("path").join(__dirname, "..", ".tmp", "email.html");
let s = fs.readFileSync(p, "utf8");
if (s.includes("__pollspeed")) { console.log("already patched"); process.exit(0); }
const a = "const{newMail,changed}=await loadList(!lastList);if(!changed)return;";
if (s.split(a).length !== 2) throw new Error("poll line not found once");
s = s.replace(a, "const{newMail,changed}=await loadList(!lastList);if(!changed)return;/*__pollspeed*/if(typeof window.__pollSkip==='function'&&window.__pollSkip())return;");
const add = `<script>/* __pollspeed 16 Dec 2026: see server/patch-poll-speed.js */
(function(){try{
 var P=null;
 function idOf(x){try{var d=boxDept()[String(x.mailbox||'').toLowerCase()];return d?d+':'+x.gmail_thread_id:''}catch(e){return ''}}
 function vis(id){try{var t=T_(id);return !!(t&&seeMine(t))}catch(e){return true}}
 var _a=api;api=async function(action,p){var since=action==='list'&&p&&p.since;var r=await _a.apply(this,arguments);
  try{if(since&&r&&Array.isArray(r.threads)){var ids=r.threads.map(idOf).filter(Boolean);P={ids:ids,before:ids.some(vis)}}else if(action==='list')P=null}catch(e){logErr(e);P=null}
  return r};
 window.__pollSkip=function(){try{var x=P;P=null;if(!x||!x.ids.length||x.before)return false;
  if(typeof openId!=='undefined'&&openId&&x.ids.indexOf(openId)>=0)return false;
  try{PASS++}catch(e){logErr(e)}if(x.ids.some(vis))return false;window.__pollSkipped=(window.__pollSkipped||0)+1;return true}catch(e){logErr(e);return false}};
 var _io=isOtp,OC=new Map();
 isOtp=function(t){if(!t)return false;var k=String(t.sub||'')+'\\u0001'+String(t.pre||t.snippet||'');var v=OC.get(k);if(v===undefined){v=_io(t);if(OC.size>30000)OC.clear();OC.set(k,v)}return v};
}catch(e){logErr(e)}})();
</script>
`;
s = s.trimEnd() + "\n" + add;
fs.writeFileSync(p, s);
console.log("patched");
