/* 8 Dec 2026: Home / View / Help tabs above the command bar. Only uses buttons and functions the app already has (zoom, theme switch, Topics bar, folder pane, shortcuts list, feedback, what's new, My rules). Idempotent (__rztabs). */
const fs=require('fs');const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
if(s.includes('__rztabs:start')){console.log('already patched');process.exit(0)}
const blk=`<script>/* __rztabs:start */(function(){
var st=document.createElement('style');st.textContent='#rzTabs{flex:0 0 auto;display:flex;gap:18px;padding:4px 14px 0;background:var(--surface-0,#f3f2f1);border-bottom:1px solid var(--line,#d6d3d1)}#rzTabs button{font:inherit;font-size:13px;font-weight:600;background:none;border:0;border-bottom:3px solid transparent;padding:4px 2px 5px;color:#555;cursor:pointer;min-height:30px}#rzTabs button[aria-selected=true]{color:#111;border-bottom-color:#1f5fa8}#rzTabs button:focus-visible{outline:2px solid #0f6cbd}#rzView,#rzHelp{flex:0 0 auto;display:none;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 12px;border-bottom:1px solid var(--line,#d6d3d1)}#rzView button,#rzHelp button{font:inherit;font-size:13px;font-weight:600;min-height:32px;padding:4px 10px;border:1px solid #c8c6c4;background:#f7f6f5;color:#1b1a19;border-radius:6px;cursor:pointer;white-space:nowrap}#rzView button:hover,#rzHelp button:hover{background:#ece9e7}#rzView .sp{width:1px;height:20px;background:#c8c6c4}@media(max-width:700px){#rzTabs,#rzView,#rzHelp{display:none!important}}[data-theme=dark] #rzTabs button,.dark #rzTabs button{color:#bbb}[data-theme=dark] #rzTabs button[aria-selected=true],.dark #rzTabs button[aria-selected=true]{color:#fff}[data-theme=dark] #rzView button,[data-theme=dark] #rzHelp button,.dark #rzView button,.dark #rzHelp button{background:#3a3938;color:#f2eeeb;border-color:#666}';document.head.appendChild(st);
var TAB='home';
function B(l,a){return '<button type="button" data-a="'+a+'">'+l+'</button>'}
function click(sel){var e=document.querySelector(sel);if(e)e.click();else try{toast('Not available here')}catch(x){logErr(x)}}
function act(a){
 if(a==='zout')click('#zOut');else if(a==='zreset')click('#zReset');else if(a==='zin')click('#zIn');
 else if(a==='theme'){var r=document.documentElement,dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;r.dataset.theme=dark?'light':'dark'}
 else if(a==='topics')click('[data-lbtog]');else if(a==='pane')click('#hamb');
 else if(a==='fb'){try{window.rzFeedback()}catch(x){logErr(x)}}
 else if(a==='keys')document.dispatchEvent(new KeyboardEvent('keydown',{key:'?',bubbles:true}));
 else if(a==='new'){try{window.rzReleaseNotes(true)}catch(x){logErr(x);try{toast('Nothing new to show')}catch(y){logErr(y)}}}
 else if(a==='rules'){click('#meBtn');setTimeout(function(){var b=[].slice.call(document.querySelectorAll('#layer button,.menu button,[role=menu] button')).filter(function(x){return /my rules/i.test(x.textContent)})[0];if(b)b.click()},250)}}
function show(){var h=document.getElementById('rzCmd'),v=document.getElementById('rzView'),p=document.getElementById('rzHelp'),t=document.getElementById('rzTabs');if(!t)return;
 var on=typeof app!=='undefined'&&app==='mail';t.style.display=on?'':'none';
 if(h)h.style.display=(on&&TAB==='home')?'':'none';v.style.display=(on&&TAB==='view')?'flex':'none';p.style.display=(on&&TAB==='help')?'flex':'none';
 t.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.t===TAB))})}
function build(){var cmd=document.getElementById('rzCmd');if(!cmd||document.getElementById('rzTabs')){return}
 var t=document.createElement('div');t.id='rzTabs';t.setAttribute('role','tablist');t.innerHTML='<button type="button" role="tab" data-t="home">Home</button><button type="button" role="tab" data-t="view">View</button><button type="button" role="tab" data-t="help">Help</button>';
 var v=document.createElement('div');v.id='rzView';v.setAttribute('role','toolbar');v.setAttribute('aria-label','View options');v.innerHTML=B('Text smaller','zout')+B('100%','zreset')+B('Text bigger','zin')+'<span class="sp"></span>'+B('Light or dark','theme')+'<span class="sp"></span>'+B('Topics bar','topics')+B('Folder pane','pane');
 var p=document.createElement('div');p.id='rzHelp';p.setAttribute('role','toolbar');p.setAttribute('aria-label','Help');p.innerHTML=B('Feedback or complaint','fb')+B('Keyboard shortcuts','keys')+B('What is new','new')+B('My rules','rules');
 cmd.parentNode.insertBefore(t,cmd);cmd.parentNode.insertBefore(v,cmd.nextSibling);cmd.parentNode.insertBefore(p,v.nextSibling);
 t.addEventListener('click',function(e){var b=e.target.closest('button[data-t]');if(b){TAB=b.dataset.t;show()}});
 [v,p].forEach(function(x){x.addEventListener('click',function(e){var b=e.target.closest('button[data-a]');if(b)act(b.dataset.a)})})}
setInterval(function(){try{build();show()}catch(e){logErr(e)}},700);
})();/* __rztabs:end */</script>`;
fs.writeFileSync(f,s+"\n"+blk+"\n");console.log('patched');
