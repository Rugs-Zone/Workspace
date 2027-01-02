/* Speed plan C part 2 (2 Jan 2027): the quiet background downloads wait for a quiet moment.
   - rzIdleWait(maxMs): resolves when nothing was typed/clicked/scrolled for 2.5 s, or after maxMs (so it can never hold mail back for ever).
   - older mail ("all" phase, between pages) and the big follow-up list 15 s after sign-in wait for it.
   Nothing is skipped or dropped: the same pages are fetched, only later. The "recent" phase (sign-in waits for it) and pages asked for by scrolling are NOT delayed.
   Run on .tmp/email.html (needs the part 1 patch: __rzLastIn) */
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__ph2idle')){console.log('already');process.exit(0)}
const a="window.rzWorking=()=>Date.now()-(window.__rzLastIn||0)<600;";
if(!s.includes(a))throw new Error('anchor a');
s=s.replace(a,a+"\n/* __ph2idle */window.rzIdleWait=function(maxMs){return new Promise(function(res){var t0=Date.now();(function tick(){var quiet=Date.now()-(window.__rzLastIn||0)>=2500;if(quiet||Date.now()-t0>=(maxMs||60000))return res();setTimeout(tick,400)})()})};");
const b="   if(all)await new Promise(go=>setTimeout(go,window.SLOW_PC?900:250))}}";
if(!s.includes(b))throw new Error('anchor b');
s=s.replace(b,"   if(all){await new Promise(go=>setTimeout(go,window.SLOW_PC?900:250));if(!onePage&&window.rzIdleWait)await window.rzIdleWait(60000)}}}");
const c="window.rzFullLater=function(){setTimeout(function(){try{if(!window.__liveReady)return;\n  loadList(true)";
if(!s.includes(c))throw new Error('anchor c');
s=s.replace(c,"window.rzFullLater=function(){setTimeout(function(){try{if(!window.__liveReady)return;\n  (window.rzIdleWait?window.rzIdleWait(60000):Promise.resolve()).then(function(){return loadList(true)})");
fs.writeFileSync(f,s);console.log('patched');
