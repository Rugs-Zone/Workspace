// patch-assign-time.js - 15 Dec 2026 (Priyanshu for Jai Mala): on a Team Designing (designer@) mail that was assigned, the top of
// the reading pane shows "Assigned to X by Y · 15 Dec, 12:40 pm". Display only: no rule, list, count or owner changes. Safe to run twice.
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, "..", ".tmp", "email.html");
let s = fs.readFileSync(f, "utf8");
if (s.includes("__assigntime")) { console.log("already patched"); process.exit(0); }
const end = s.lastIndexOf("</script>");
s = s.slice(0, end) + `
/* __assigntime 15 Dec 2026: Team Designing - who assigned the mail and when, at the top of the reading pane (display only) */
(function(){
 var isDes=function(d){try{var x=dept(d);return !!x&&/^designer@/i.test(String(x.box||''))}catch(e){logErr(e);return false}};
 var dt=function(ms){try{return new Date(ms).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}catch(e){logErr(e);return ''}};
 try{var _rr=renderRead;renderRead=function(){var r=_rr.apply(this,arguments);try{
   var t=S.threads.find(function(x){return x.id===openId});var el=document.getElementById('read');
   if(t&&el&&isDes(t.dept)&&!el.querySelector('.asgtime')){
     var h=(t.hist||[]).filter(function(x){return x&&(x.t==='a'||/^(Assigned|Auto-assigned|Given) to /.test(String(x.txt||'')))}).sort(function(a,b){return (b.at||0)-(a.at||0)})[0];
     if(h){var d=document.createElement('div');d.className='asgtime';d.setAttribute('role','note');
       d.style.cssText='margin:6px 12px;padding:6px 10px;border-left:3px solid var(--blue,#0F6CBD);background:var(--hover,#eef4fb);font-size:13px;border-radius:4px';
       d.textContent=String(h.txt||'')+(h.at?' \\u00b7 '+dt(h.at):'');el.insertBefore(d,el.firstChild)}}
  }catch(e){logErr(e,'asgtime')}return r}}catch(e){logErr(e)}
})();
/* __assigntime:end */` + s.slice(end);
fs.writeFileSync(f, s); console.log("patched");
