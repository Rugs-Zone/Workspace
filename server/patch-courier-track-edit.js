// 14 Dec 2026: Courier - the person who filled a tracking no. (and Admin) can correct it: ✏ Edit next to the number.
// Box: tracking number, courier company, tracking date. History line "Tracking edited by X · old → new · date time".
// Server side: server/sql/2026-12-14-courier-tracking-edit.sql (cd_inv_track_edit + cd_inv_track refuses others).
const fs=require('fs');
const HELP="const trackUrl=r=>{";
const edits=[
 // helpers (before trackUrl)
 [HELP,
  "const CD_BUILD='2026-12-14-1';\n"+
  "const canTE=r=>!!(r&&r.tracking_no&&ME&&(ME.role==='adm'||r.tracking_by===ME.id));\n"+
  "const tEditBtn=r=>canTE(r)?` <button class=\"btn sm\" data-a=\"tedit\" data-id=\"${r.id}\" title=\"Correct this tracking no.\" aria-label=\"Edit tracking no. ${esc(r.tracking_no)}\">&#9999; Edit</button>`:'';\n"+
  "const tHist=r=>{const h=r.tracking_hist||[];if(!h.length)return '';const e=h[h.length-1];return `<div class=\"note\">Tracking edited by ${esc(e.by_name||'')} · ${esc(e.note||'')} · ${esc(new Date(e.at).toLocaleString('en-IN'))}${h.length>1?' ('+h.length+' edits)':''}</div>`};\n"+
  "const tCell=r=>r.tracking_no?esc(r.tracking_no)+tEditBtn(r)+tHist(r):'';\n"+HELP],
 // invoice list
 ["<td>${esc(r.tracking_no||'')}</td><td class=\"num\">${rowBtns(r)}</td>","<td>${tCell(r)}</td><td class=\"num\">${rowBtns(r)}</td>"],
 // courier tracking page (shipTable)
 ["<td>${esc(r.tracking_no)}</td><td id=\"st${r.id}\">","<td>${tCell(r)}</td><td id=\"st${r.id}\">"],
 // tracking details page (Shipped)
 ["<td>${esc(r.tracking_no)}</td><td>${esc(fdate(r.tracking_at))}</td>","<td>${tCell(r)}</td><td>${esc(fdate(r.tracking_at))}</td>"],
 // invoice page: once filled the number is shown, not an open box (only the filler / Admin can change it, through Edit)
 ["<input id=\"tn${r.id}\" class=\"grow\" data-tn value=\"${esc(r.tracking_no||'')}\" placeholder=\"Add next day when the courier gives it\" style=\"max-width:340px\"><button class=\"btn sm pri\" data-a=\"tsave\" data-id=\"${r.id}\">Save</button>",
  "${r.tracking_no?`<b id=\"tn${r.id}\">${esc(r.tracking_no)}</b>${tEditBtn(r)}`:`<input id=\"tn${r.id}\" class=\"grow\" data-tn value=\"\" placeholder=\"Add next day when the courier gives it\" style=\"max-width:340px\"><button class=\"btn sm pri\" data-a=\"tsave\" data-id=\"${r.id}\">Save</button>`}"],
 ["${r.tracking_at?`<span class=\"note\">added ${esc(fdate(r.tracking_at))}</span>`:''}</div>\n   ${buyerBox(r)}",
  "${r.tracking_at?`<span class=\"note\">added ${esc(fdate(r.tracking_at))}${r.tracking_by_name?' by '+esc(r.tracking_by_name):''}</span>`:''}</div>${tHist(r)}\n   ${buyerBox(r)}"],
 // the Edit box
 ["  case 'tsave':{",
  "  case 'tedit':{let r=find(id);if(!canTE(r)){toast('Only the person who filled this tracking no. or Admin can edit it.');break}\n"+
  "    const crs=[...new Set(['FedEx Direct','Direct DHL','Other'].concat(rows.map(courierOf)).filter(Boolean))];\n"+
  "    let v={no:r.tracking_no,cr:courierOf(r),d:r.tracking_at?new Date(new Date(r.tracking_at).getTime()+198e5).toISOString().slice(0,10):''},err='';\n"+
  "    for(;;){const ok=await ask('Edit tracking no. - '+r.inv_no,`${err?`<div class=\"msg err\" role=\"alert\" style=\"margin-bottom:8px\">${esc(err)}</div>`:''}<label class=\"lbl\" for=\"te_no\">Tracking number</label><input id=\"te_no\" value=\"${esc(v.no)}\" autocomplete=\"off\" spellcheck=\"false\"><label class=\"lbl\" for=\"te_cr\" style=\"margin-top:8px\">Courier company</label><input id=\"te_cr\" list=\"te_crl\" value=\"${esc(v.cr)}\"><datalist id=\"te_crl\">${crs.map(c=>`<option value=\"${esc(c)}\">`).join('')}</datalist><label class=\"lbl\" for=\"te_d\" style=\"margin-top:8px\">Tracking date</label><input id=\"te_d\" type=\"date\" value=\"${esc(v.d)}\" max=\"${today()}\"><p class=\"note\" style=\"margin:8px 0 0\">Was: ${esc(r.tracking_no)} · ${esc(courierOf(r)||'-')} · ${esc(fdate(r.tracking_at))}</p>`,'Save');\n"+
  "      if(!ok)break;v={no:$('te_no').value.trim(),cr:$('te_cr').value.trim(),d:$('te_d').value};\n"+
  "      if(!v.no){err='Tracking number cannot be empty.';continue}\n"+
  "      const x=await api('cd_inv_track_edit',{p_id:id,p_no:v.no,p_courier:v.cr,p_date:v.d||null});\n"+
  "      if(!x.ok){err=x.error||'Not saved.';continue}\n"+
  "      setRow(x.row);delete stat[id];toast(x.same?'Nothing changed':'Tracking no. corrected');go();r=find(id);if(!x.same&&r)fxRefreshAll([r]);break}\n"+
  "    break}\n  case 'tsave':{"],
];
function patch(t,label){for(const [a,b] of edits){const n=t.split(a).length-1;if(n!==1)throw new Error(label+': expected 1 match, found '+n+' for: '+a.slice(0,70));t=t.replace(a,()=>b)}return t}
let idx=fs.readFileSync('index.html','utf8');
const re=/(COURIER_HTML_B64\s*=\s*["'`])([A-Za-z0-9+\/=]+)/;const m=idx.match(re);
const live=Buffer.from(m[2],'base64').toString('utf8');
if(Buffer.from(live,'utf8').toString('base64')!==m[2])throw new Error('base64 does not round-trip');
const done1=live.includes("CD_BUILD='2026-12-14-1'");if(done1)console.log('part 1 already patched');else{
const nl=patch(live,'index.html');fs.writeFileSync('.tmp/courier-patched.html',nl);
fs.writeFileSync('index.html',idx.replace(re,(_,p)=>p+Buffer.from(nl,'utf8').toString('base64')));
try{fs.writeFileSync('courier_dashboard.html',patch(fs.readFileSync('courier_dashboard.html','utf8'),'courier_dashboard.html'));console.log('courier_dashboard.html patched')}catch(e){console.log('courier_dashboard.html skipped: '+e.message)}
console.log('index.html patched')}
// part 2: the Invoice history page names the edit
{const A="tracking:'Tracking no. added',delete:'Deleted'}",B="tracking:'Tracking no. added',track_edit:'Tracking edited',delete:'Deleted'}";
 let i2=fs.readFileSync('index.html','utf8');const m2=i2.match(re);let l2=Buffer.from(m2[2],'base64').toString('utf8');
 if(!l2.includes(B)){if(l2.split(A).length!==2)throw new Error('history label: no single match');l2=l2.replace(A,()=>B);fs.writeFileSync('index.html',i2.replace(re,(_,p)=>p+Buffer.from(l2,'utf8').toString('base64')));console.log('history label added')}}
