// 23 Dec 2026, bug 17: renaming a parent folder updated only the folder list; my moved mails and rules kept the old names.
// node server/mailapp-b64.js decode && node server/patch-folder-rename-17.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-8"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__ren17")) { console.log("already done"); process.exit(0); }
const a = s.indexOf(" /* 5 - a renamed folder keeps its mails */"), z = s.indexOf("}catch(e){logErr(e,'pfold')}})();", a);
if (a < 0 || z < 0) throw new Error("rename block not found");
s = s.slice(0, a) + ` /* 5 - a renamed folder (and its subfolders) keeps my mails and my rules: __ren17, all saved in ONE save */
 var _sm=saveMyFolders;saveMyFolders=function(list){try{var old=Array.isArray(S.prefs&&S.prefs.folders)?S.prefs.folders:[],to={};
   if(Array.isArray(list)&&list.length===old.length)old.forEach(function(o,i){var n=list[i];if(n!==o&&list.indexOf(o)<0&&old.indexOf(n)<0)to[o]=n});
   if(Object.keys(to).length){var map=Object.assign({},PF());Object.keys(map).forEach(function(k){if(to[map[k]])map[k]=to[map[k]]});
    var p={folders:list,pfold:map},ch=0,rules=mrRaw().map(function(r){if(r&&(!r.by||r.by===ME)&&r.a&&to[r.a.move]){ch=1;return Object.assign({},r,{a:Object.assign({},r.a,{move:to[r.a.move]})})}return r});
    if(ch){p[MR_KEY]=rules;MRV=''}
    S.prefs=Object.assign({},S.prefs,p);window.__pfv=(window.__pfv||0)+1;clearTimeout(_sv);api('savePrefs',{prefs:p}).catch(function(e){toast('Not saved: '+e.message)});return}}catch(x){logErr(x,'pfold')}
  return _sm.apply(this,arguments)};
` + s.slice(z);
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
