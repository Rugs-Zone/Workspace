/* Part 1(b) 2 Jan 2027: background saving waits while the person is working.
   The small local save (settings, drafts) and the memory sweep wait until 0.6 s after the last key / click / scroll; the save waits at most 3 s in total,
   and the page-hide / close save and a forced sweep are unchanged. Run on .tmp/email.html */
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__ph1b')){console.log('already');process.exit(0)}
const a="const save=()=>{if(!window.__rzSaveT)window.__rzSaveT=setTimeout(rzSaveNow,800);if(window.__liveReady)liveFlush()};";
if(!s.includes(a))throw new Error('anchor save');
s=s.replace(a,"/* __ph1b */window.__rzLastIn=0;['keydown','mousedown','wheel','scroll','touchstart'].forEach(ev=>addEventListener(ev,()=>{window.__rzLastIn=Date.now()},{capture:true,passive:true}));\nwindow.rzWorking=()=>Date.now()-(window.__rzLastIn||0)<600;\nconst rzSaveLazy=()=>{if(window.__rzSaveT&&window.rzWorking()&&Date.now()-(window.__rzSaveAt||0)<3000){window.__rzSaveT=setTimeout(rzSaveLazy,500);return}rzSaveNow()};\nconst save=()=>{if(!window.__rzSaveT){window.__rzSaveAt=Date.now();window.__rzSaveT=setTimeout(rzSaveLazy,800)}if(window.__liveReady)liveFlush()};");
const b="function memSweep(force){\n const now=Date.now();\n if(!force&&now-MEM_AT<MEM_EVERY)return;";
if(!s.includes(b))throw new Error('anchor sweep');
s=s.replace(b,"function memSweep(force){\n const now=Date.now();\n if(!force&&now-MEM_AT<MEM_EVERY)return;\n if(!force&&window.rzWorking&&window.rzWorking())return;/* __ph1b: not while the person is typing or clicking; the next draw tries again */");
fs.writeFileSync(f,s);console.log('patched');
