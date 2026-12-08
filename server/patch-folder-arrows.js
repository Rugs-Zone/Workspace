/* 8 Dec 2026: fold arrows on every folder-pane group (Outlook style). Groups made by the app already fold and remember it (data-gtog); the arrow was never drawn because the CSS only matched h4. Also the Outlook-layer groups (Favourite folders, Saved searches) now fold, remembered in the browser. Idempotent (__folderarrows). */
const fs=require('fs');const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
if(s.includes('__folderarrows:start')){console.log('already patched');process.exit(0)}
const blk=`<script>/* __folderarrows:start */(function(){
var st=document.createElement('style');st.textContent='.fgroup .h4 button{display:flex;align-items:center;gap:6px;cursor:pointer}.fgroup .h4 button::before{content:"\\\\25BE";font-size:12px;transition:transform .15s}.fgroup.closed .h4 button::before{transform:rotate(-90deg)}.fgroup.closed>.gbody{display:none}';document.head.appendChild(st);
var K='rz-fold-';
function get(k){try{return localStorage.getItem(K+k)==='1'}catch(e){logErr(e);return false}}
function put(k,v){try{localStorage.setItem(K+k,v?'1':'0')}catch(e){logErr(e)}}
function sync(){document.querySelectorAll('.fgroup.olfav,.fgroup.olsaved').forEach(function(g){var k=g.classList.contains('olfav')?'olfav':'olsaved';if(g.dataset.fz)return;g.dataset.fz='1';var b=g.querySelector('.h4 button');if(get(k)){g.classList.add('closed');if(b)b.setAttribute('aria-expanded','false')}})}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.fgroup.olfav .h4 button,.fgroup.olsaved .h4 button');if(!b)return;var g=b.closest('.fgroup');var c=g.classList.toggle('closed');b.setAttribute('aria-expanded',c?'false':'true');put(g.classList.contains('olfav')?'olfav':'olsaved',c)});
setInterval(function(){try{sync()}catch(e){logErr(e)}},1000);
})();/* __folderarrows:end */</script>`;
fs.writeFileSync(f,s+"\n"+blk+"\n");console.log('patched');
