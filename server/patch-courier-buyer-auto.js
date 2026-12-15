/* 15 Dec 2026 - Courier: an International invoice on the BUYER'S courier account (any courier: DHL, UPS,
   FedEx...) is approved automatically 1 minute after it is sent. The database does the approving
   (cd_inv_auto_buyer_sweep, pg_cron every 15 s); this page shows the countdown and asks the server
   the moment it ends (cd_inv_auto_buyer) so the row turns Approved at once. Patches COURIER_HTML_B64. */
const fs = require('fs');
function rep(t, a, b, want) { const n = t.split(a).length - 1; if (n !== want) throw new Error('expected ' + want + ', found ' + n + ': ' + a.slice(0, 70)); return t.split(a).join(b); }
function patch(t) {
  if (t.includes('__cdBuyerAuto')) throw new Error('already patched');
  t = rep(t, "r.status==='Submitted'?'With Preeti':r.status", "stLbl(r)", 2);
  t = rep(t, "function acctOf(r){", `/* __cdBuyerAuto 15 Dec 2026: buyer's-account invoices approve themselves 1 minute after sending */
const AUTO_MS=60000;
function autoAt(r){return r&&r.status==='Submitted'&&acctOf(r).onBuyer&&r.submitted_at?new Date(r.submitted_at).getTime()+AUTO_MS:0}
function stLbl(r){const t=autoAt(r);return t?'<span data-autoap="'+t+'" title="On the buyer\\'s account - approved automatically 1 minute after it was sent">Auto-approve in 1:00</span>':(r.status==='Submitted'?'With Preeti':r.status)}
let autoAsked=0;
setInterval(()=>{const els=document.querySelectorAll('[data-autoap]');if(!els.length)return;let due=false;
 els.forEach(e=>{const left=Math.ceil((+e.dataset.autoap-Date.now())/1000);if(left<=0){e.textContent='Approving...';due=true}else e.textContent='Auto-approve in 0:'+String(Math.min(left,59)).padStart(2,'0')});
 if(due&&Date.now()-autoAsked>8000&&typeof ME!=='undefined'&&ME){autoAsked=Date.now();api('cd_inv_auto_buyer').then(()=>setTimeout(tick,300))}},1000);
function acctOf(r){`, 1);
  t = rep(t, "toast('Sent to Preeti')", "toast(acctOf(x.row||{}).onBuyer?'Sent - on the buyer\\'s account, so it is approved automatically in 1 minute':'Sent to Preeti')", 1);
  t = rep(t, "An International invoice goes to Preeti for approval.", "An International invoice goes to Preeti for approval - unless it is on the buyer\\'s account (DHL, UPS, FedEx...): then it is approved automatically 1 minute after you send it.", 1);
  return t;
}
let idx = fs.readFileSync('index.html', 'utf8');
const re = /(COURIER_HTML_B64\s*=\s*["'`])([A-Za-z0-9+\/=]+)/;
const m = idx.match(re); if (!m) throw new Error('COURIER_HTML_B64 not found');
const live = Buffer.from(m[2], 'base64').toString('utf8');
if (Buffer.from(live, 'utf8').toString('base64') !== m[2]) throw new Error('base64 does not round-trip');
const out = patch(live);
fs.writeFileSync('.tmp/courier-patched.html', out);
fs.writeFileSync('index.html', idx.replace(re, (_, p) => p + Buffer.from(out, 'utf8').toString('base64')));
console.log('COURIER_HTML_B64 patched', live.length, '->', out.length);
