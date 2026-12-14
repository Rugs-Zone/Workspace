/* patch-onedel.js - 14 Dec 2026 (Team Pulse: "I deleted one mail and the whole trail went")
 * Since 10 Dec every row in the list is ONE mail, but the Delete key, the ribbon Delete button (it presses the Delete key)
 * and the small bin on a row still moved the WHOLE conversation to Deleted. Only right-click > Delete took one mail.
 * Now, on a row that is one mail of a conversation with 2+ mails, all three take ONLY that mail (same as right-click:
 * hideMsg, Undo 10 s, Gmail keeps it). "Delete whole conversation" stays in the right-click menu. A conversation with
 * one mail, or several ticked rows, behaves as before. Usage: node server/patch-onedel.js [file]. Safe to run twice. */
const fs = require("fs");
const F = process.argv[2] || require("path").join(__dirname, "..", ".tmp", "email.html");
let h = fs.readFileSync(F, "utf8");
if (h.includes("__onedel")) { console.log("patch-onedel: already applied"); process.exit(0); }
const A0 = "hide(t,m,false).then(function(){var i=t.msgs.indexOf(m);";
const A1 = ".catch(function(er){toast('Not deleted: '+er.message)})},true);";
const a = h.indexOf(A0), b = h.indexOf(A1, a);
if (a < 0 || b < 0 || h.indexOf(A0, a + 1) >= 0) throw new Error("single-mail delete block not found once");
const chain = h.slice(a, b + ".catch(function(er){toast('Not deleted: '+er.message)})".length);
h = h.slice(0, a) + "window.rzDelOne(t,m)},true);\n/*__onedel*/window.rzDelOne=function(t,m){return " + chain + "};" + h.slice(b + A1.length);

const BLOCK = `<script>/* __onedel:start 14 Dec 2026 - see server/patch-onedel.js */
(function(){
 function one(row){try{if(!row||typeof T_!=='function'||!window.rzDelOne)return null;var t=T_(row.getAttribute('data-open'));
  if(!t||!t.msgs||t.msgs.length<2)return null;if(canSee(t.dept)!=='full')return null;
  var mi=row.getAttribute('data-mi');if(mi==null||mi==='')return null;var m=t.msgs[+mi];if(!m||!m.gid)return null;return{t:t,m:m}}catch(e){logErr(e,'onedel');return null}}
 function go(p){if(typeof can==='function'&&!can('delete')){toast("You can't delete mail");return}window.rzDelOne(p.t,p.m)}
 /* Delete key, # and the ribbon Delete (which presses Delete): the selected row */
 document.addEventListener('keydown',function(e){try{if(e.key!=='Delete'&&e.key!=='#')return;if(e.ctrlKey||e.metaKey||e.altKey)return;
  var tg=e.target;if(tg&&(/INPUT|TEXTAREA|SELECT/.test(tg.tagName)||tg.isContentEditable))return;var L=document.getElementById('layer');if(L&&L.innerHTML)return;
  if(typeof app!=='undefined'&&app!=='mail')return;if(typeof SEL!=='undefined'&&SEL&&SEL.size>1)return;
  if(typeof openId==='undefined'||openId==null)return;
  var row=document.querySelector('.list .m.open[data-open="'+CSS.escape(String(openId))+'"]');var p=one(row);if(!p)return;
  e.preventDefault();e.stopImmediatePropagation();go(p)}catch(x){logErr(x,'onedel key')}},true);
 /* the small bin on a row */
 document.addEventListener('click',function(e){try{var b=e.target.closest&&e.target.closest('[data-qdel]');if(!b)return;
  var p=one(b.closest('.list .m[data-open]'));if(!p)return;e.preventDefault();e.stopImmediatePropagation();go(p)}catch(x){logErr(x,'onedel bin')}},true);
})();
/* __onedel:end */</script>`;
const END = "</html>";
const k = h.lastIndexOf(END);
h = k > h.length - 200 ? h.slice(0, k) + BLOCK + "\n" + h.slice(k) : h + BLOCK;
fs.writeFileSync(F, h);
console.log("patch-onedel: Delete key, ribbon Delete and the row bin now take only that one mail");
