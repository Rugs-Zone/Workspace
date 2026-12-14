/* patch-beat.js - 14 Dec 2026 (scorecard: speed headroom)
 * The app had 44 repeating timers (gate limit 45). Most were small "look again every second" loops
 * added by later patch layers, each waking old PCs on its own. This patch adds ONE shared timer
 * (rzEvery, ticks every 500 ms) and moves every permanent loop that is never stopped onto it.
 * Loops that are stopped again (clearInterval) keep their own timer. Same work, same periods
 * (700/800 ms loops now run at the next 500 ms tick, i.e. every 1 s).
 * Usage: node server/patch-beat.js [file]   (default .tmp/email.html). Safe to run twice. */
const fs = require("fs");
const F = process.argv[2] || require("path").join(__dirname, "..", ".tmp", "email.html");
let h = fs.readFileSync(F, "utf8");
if (h.includes("/* __beat:start")) { console.log("patch-beat: already applied"); process.exit(0); }

const BEAT = `<script>/* __beat:start 14 Dec 2026 - ONE repeating timer for the whole app. rzEvery(fn, ms) runs fn about every ms
   (checked every 500 ms, every 1 s in Lite mode). Old PCs wake once per tick instead of once per loop. rzBeatInfo() in the console lists the jobs. */
(function(){if(window.rzEvery)return;var J=[],N=0,BASE=500;
var odd=0;function tick(){if(window.LITE&&(odd^=1))return;var n=Date.now();for(var i=0;i<J.length;i++){var j=J[i];if(n<j.due)continue;j.due=n+j.ms;var t0=performance.now();
try{j.fn()}catch(e){try{(window.logErr||console.warn)(e,'beat')}catch(x){console.warn(x)}}j.runs++;j.t+=performance.now()-t0}}
window.rzEvery=function(fn,ms){ms=Math.max(BASE,+ms||1000);var j={id:++N,fn:fn,ms:ms,due:Date.now()+ms,runs:0,t:0,at:(new Error().stack||'').split('\\n')[2]||''};J.push(j);return j.id};
window.rzStopEvery=function(id){for(var i=J.length;i--;)if(J[i].id===id)J.splice(i,1)};
window.rzBeatInfo=function(){return J.map(function(j){return{id:j.id,every:j.ms,runs:j.runs,ms:Math.round(j.t),at:String(j.at).trim().slice(0,90)}})};
setInterval(tick,BASE);})();
/* __beat:end */</script>`;

const anchor = "<script>/* 4 Dec 2026: errors that used to be swallowed";
if (h.split(anchor).length !== 2) throw new Error("anchor not found once");
h = h.replace(anchor, BEAT + anchor);

/* permanent loops (return value not kept, never cleared) - matched by the text just before them */
const SITES = [
  "/* follow-up reminders + snooze wake-up */ setInterval(",
  "const PRES={};setInterval(",
  "addEventListener('click',e=>{if(!e.target.closest('#stT'))return;e.preventDefault(); if(typeof syncNow==='function')syncNow();try{stbarPaint()}catch(e){logErr(e)}}); setInterval(",
  "offer()}).catch(e=>logErr(e))}; setInterval(check,60000);setInterval(",
  "offer()}).catch(e=>logErr(e))}; setInterval(",
  "try{setInterval(()=>{try{memSweep(true)}",
  "try{setInterval(maintPaint,1000)}",
  "try{setInterval(function(){try{memGuard(true)}",
  "try{setInterval(function(){try{window.__memGuard(true)}",
  "/* ---- always FINISH: nothing may spin for ever ---- */ try{setInterval(",
  "setTimeout(sweep,4000);setInterval(sweep,20000);",
  "/* other people's deletes arrive every 3 minutes */ setInterval(",
  "/* other people's shares arrive every 3 minutes */ setInterval(",
  "setInterval(addBtn,1500);",
  "setInterval(addBtn,1000);",
  "},6000);setInterval(function(){if(typeof ME!=='undefined'&&ME)load()},120000);",
  "setInterval(check,60000);setTimeout(check,8000);",
  "var mineSet=null,lastMe=null; setInterval(",
  "/* __emptybodyfetch:start 8 Dec 2026 - a mail stored with no words is read from Gmail when its conversation is open */ setInterval(",
  "setInterval(go,1000);go();",
  "setInterval(function(){try{bar()}catch(e){logErr(e)}},700);",
  "setInterval(function(){try{sync()}catch(e){logErr(e)}},1000);",
  "setInterval(function(){try{btn()}catch(e){logErr(e)}},800);",
  "setInterval(function(){try{build();show()}catch(e){logErr(e)}},700);",
  "setTimeout(load,4000);setInterval(load,60000);",
  "setTimeout(load,4000);setInterval(load,600000);",
  "var lastMe='';setInterval(",
  "}catch(e){logErr(e)} setInterval(function(){try{var bar=document.querySelector('#read .rtitle')",
  "setInterval(rem,60000);setTimeout(rem,15000);",
  "setInterval(function(){try{if(document.hidden)return;groupBar();paneBtns()}",
  "setInterval(function(){try{if(document.hidden)return;addBtns();folderTab();stbar();stack()}",
  "setTimeout(sweep,6000);setInterval(sweep,20000);",
  "var seen=null;setInterval(",
  "setTimeout(send,120000); window.setInterval(",
];
let done = 0;
const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ +/g, "\\s*");
for (const s of SITES) {
  const re = new RegExp(esc(s), "g"); const hits = h.match(re) || [];
  if (hits.length !== 1) throw new Error("site not found exactly once (" + hits.length + "): " + s.slice(0, 80));
  /* swap only the LAST setInterval( in the matched text (the one at the end of the snippet or the only one) */
  const m = hits[0], i = m.lastIndexOf("setInterval(");
  h = h.replace(m, () => m.slice(0, i) + "rzEvery(" + m.slice(i + "setInterval(".length)); done++;
}
fs.writeFileSync(F, h);
console.log("patch-beat: shared timer added, " + done + " loops moved onto it");
