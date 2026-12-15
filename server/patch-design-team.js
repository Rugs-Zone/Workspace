// patch-design-team.js - 15 Dec 2026 (Priyanshu for Jai Mala): TEAM DESIGNING (designer@) works as one shared mailbox.
// (1) no "Needs owner" in the left pane for its people; (2) every designer@ mail is in the Inbox of everyone in the team,
// whoever owns it (R3 off for this team only); (3) Sent shows the team's sent mail to everyone in the team (R15 off for this team);
// (4) a mail that was assigned shows "Assigned to X by Y - date time" at the top of the reading pane. Safe to run twice.
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, "..", ".tmp", "email.html");
let s = fs.readFileSync(f, "utf8");
if (s.includes("__designteam")) { console.log("already patched"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("anchor not found once: " + a.slice(0, 60)); s = s.replace(a, b); };
rep("const fav=[", "const fav=(window.__desFav||(a=>a))([");
rep("/*__mr35favn*/]];", "/*__mr35favn*/]]);");
const end = s.lastIndexOf("</script>");
s = s.slice(0, end) + `
/* __designteam 15 Dec 2026: Team Designing = one shared mailbox for the whole team */
(function(){
 var isDes=function(d){try{var x=dept(d);return !!x&&/^designer@/i.test(String(x.box||''))}catch(e){logErr(e);return false}};
 var meDes=function(){try{return isDes(who(ME).dept)}catch(e){logErr(e);return false}};
 var inMyDes=function(t){try{return !!t&&isDes(t.dept)&&who(ME)&&who(ME).dept===t.dept}catch(e){logErr(e);return false}};
 window.__desFav=function(a){return meDes()?a.filter(function(x){return x[0]!=='needs'}):a};
 try{var _sm=seeMine;seeMine=function(t){if(inMyDes(t))return true;return _sm.apply(this,arguments)}}catch(e){logErr(e)}
 try{var _ss=sentSeen;sentSeen=function(t){if(inMyDes(t))return true;return _ss.apply(this,arguments)}}catch(e){logErr(e)}
 var dt=function(ms){try{return new Date(ms).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}catch(e){logErr(e);return ''}};
 try{var _rr=renderRead;renderRead=function(){var r=_rr.apply(this,arguments);try{
   var t=S.threads.find(function(x){return x.id===openId});var el=document.getElementById('read');
   if(t&&el&&isDes(t.dept)&&!el.querySelector('.desasg')){
     var h=(t.hist||[]).filter(function(x){return x&&(x.t==='a'||/^(Assigned|Auto-assigned|Given) to /.test(String(x.txt||'')))}).sort(function(a,b){return (b.at||0)-(a.at||0)})[0];
     if(h){var d=document.createElement('div');d.className='desasg';d.setAttribute('role','note');
       d.style.cssText='margin:6px 12px;padding:6px 10px;border-left:3px solid var(--blue,#0F6CBD);background:var(--hover,#eef4fb);font-size:13px;border-radius:4px';
       d.textContent='\\ud83d\\udc64 '+String(h.txt||'')+(h.at?' \\u00b7 '+dt(h.at):'');el.insertBefore(d,el.firstChild)}}
  }catch(e){logErr(e,'desasg')}return r}}catch(e){logErr(e)}
})();
/* __designteam:end */` + s.slice(end);
fs.writeFileSync(f, s); console.log("patched");
