/* patch-deleted-hide.js - 17 Dec 2026 (__delhide, Priyanshu): in the Deleted folder, EVERY way of deleting
   (Delete key, ribbon Delete, row bin, right-click Delete / Delete this mail, ticked mails -> Delete) now only
   HIDES the conversation from MY Deleted folder - the same personal hide as "Delete for me" / Empty Deleted
   (prefs.hidDel, R13j brings it back on new mail, Recover deleted items undoes it). Nothing is removed for anybody
   else and nothing reaches Gmail. Before this, those keys did nothing there, or ("Delete this mail only") hid
   the mail for the whole team. Run: node server/mailapp-b64.js decode; node server/patch-deleted-hide.js; encode. */
const fs = require("fs"), p = require("path").join(__dirname, "..", ".tmp", "email.html");
let s = fs.readFileSync(p, "utf8");
if (s.includes("__delhide")) { console.log("already patched"); process.exit(0); }
const add = `<script>/* __delhide 17 Dec 2026: see server/patch-deleted-hide.js */
(function(){try{
 var CMT=null;
 function inDel(){try{return view&&view.type==='box'&&view.folder==='deleted'}catch(e){return false}}
 function delT(id){try{var t=id&&T_(id);return t&&t.folder==='deleted'?t:null}catch(e){return null}}
 function hide(list){list=list.filter(Boolean);var seen={};list=list.filter(function(t){if(seen[t.id])return false;seen[t.id]=1;return true});if(!list.length)return false;
  phHide(list);try{SEL.clear()}catch(e){logErr(e)}if(openId&&list.some(function(t){return t.id===openId}))openId=null;render();
  var n=list.length;undoToast((n>1?n+' mails':'Mail')+' removed from your Deleted - only for you, others still see '+(n>1?'them':'it'),function(){phUnhide(list.map(function(t){return t.id}));render()});return true}
 function current(){var L=[];try{if(SEL&&SEL.size)SEL.forEach(function(id){L.push(delT(id))})}catch(e){logErr(e)}
  if(!L.filter(Boolean).length){var a=document.activeElement,r=a&&a.closest&&a.closest('.list .m[data-open]');L=[delT(r?r.dataset.open:openId)]}return L}
 window.addEventListener('keydown',function(e){if(!(e.key==='Delete'||e.key==='#')||!inDel())return;
  var tg=e.target;if(tg&&(tg.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName||'')))return;
  if(hide(current())){e.preventDefault();e.stopImmediatePropagation()}},true);
 document.addEventListener('contextmenu',function(e){var r=e.target.closest&&e.target.closest('.list .m[data-open]');CMT=r?r.dataset.open:null},true);
 window.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-qdel],[data-cm="del"],[data-cm="delmsg"],[data-bk="delete"]');if(!b)return;
  var L=b.dataset.bk==='delete'?current():b.dataset.qdel?[delT(b.dataset.qdel)]:[delT(CMT)];
  if(!L.filter(Boolean).length)return;
  if(hide(L)){e.preventDefault();e.stopImmediatePropagation();try{var m=document.querySelector('.cmenu');if(m)m.remove()}catch(er){logErr(er)}}},true);
 window.rzDelHide=1;
}catch(e){logErr(e)}})();
</script>
`;
s = s.trimEnd() + "\n" + add;
fs.writeFileSync(p, s);
console.log("patched");
