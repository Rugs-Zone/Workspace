/* 8 Dec 2026: scrolling bulletin under the header + "Feedback" item under Activity + ticket number after sending. Idempotent (marker __fbticker). */
const fs=require('fs');const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
if(s.includes('__fbticker:start')){console.log('already patched');process.exit(0)}
const A="sc.remove();toast('Thank you - the admin has it')";
if(!s.includes(A)){console.error('anchor missing');process.exit(1)}
s=s.replace(".then(function(){"+A+"})",".then(function(r){var id=r&&r.id?('RZ-'+r.id):'';sc.innerHTML='<div class=\"dlg\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Ticket created\" style=\"max-width:420px;width:92vw;padding:18px\"><h3 style=\"margin:0 0 8px\">Ticket '+id+' created</h3><p style=\"font-size:14px;margin:0 0 12px\">We will solve it within 2 hours. Please keep this number.</p><div style=\"text-align:right\"><button class=\"btn pri\" id=\"fbx2\">Close</button></div></div>';sc.querySelector('#fbx2').onclick=function(){sc.remove()}})");
const blk=`<script>/* __fbticker:start */(function(){
var st=document.createElement('style');st.textContent='#rzTick{flex:0 0 auto;height:30px;background:#fff4e5;border-bottom:1px solid #f0c27b;color:#7a3e00;font-size:13px;display:flex;align-items:center;overflow:hidden;white-space:nowrap}#rzTick span{display:inline-block;padding-left:100%;animation:rztk 40s linear infinite}#rzTick:hover span{animation-play-state:paused}@keyframes rztk{to{transform:translateX(-100%)}}@media(prefers-reduced-motion:reduce){#rzTick{white-space:normal;height:auto;padding:4px 10px}#rzTick span{animation:none;padding-left:0}}[data-theme=dark] #rzTick,.dark #rzTick{background:#3a2a12;color:#ffd9a3;border-color:#6b4a1c}';document.head.appendChild(st);
function tick(){if(document.getElementById('rzTick'))return;var h=document.querySelector('header.top'),sh=document.querySelector('.shell');if(!h||!sh)return;var d=document.createElement('div');d.id='rzTick';d.setAttribute('role','note');d.innerHTML='<span>Complaint or suggestion? Use Feedback (under Activity in the left bar). You get a ticket number and it is solved within 2 hours. Calls and messages are not counted - only tickets.</span>';sh.parentNode.insertBefore(d,sh)}
function rail(){var r=document.getElementById('rail');if(!r||r.querySelector('#railFb'))return;var b=document.createElement('button');b.id='railFb';b.type='button';b.title='Complaint or feedback';b.innerHTML='<span aria-hidden="true" style="font-size:18px;line-height:1">\\ud83d\\udcac</span>Feedback';b.onclick=function(){try{window.rzFeedback()}catch(e){logErr(e)}};r.appendChild(b)}
function go(){try{tick();rail()}catch(e){logErr(e)}}
setInterval(go,1000);go();
})();/* __fbticker:end */</script>`;
s=s.replace(/<\/script>\s*$/,m=>m)+"\n"+blk+"\n";
fs.writeFileSync(f,s);console.log('patched');
