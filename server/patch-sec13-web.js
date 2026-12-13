// 13 Dec 2026 (__sec13, audit S6): Admin -> Server -> Fix it yourself gets "Who used Switch ID" (last 30 days).
// Edits .tmp/email.html (decode first, encode after). Safe to run twice.
const fs = require("fs"); const F = ".tmp/email.html"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__sec13web")) { console.log("already patched"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("anchor not found once: " + a.slice(0, 60)); s = s.replace(a, b); };
rep("let FIXMSG='',FIXBAD=false,FIXBUSY=false,FIXBK=null,FIXWHO='';", "let FIXMSG='',FIXBAD=false,FIXBUSY=false,FIXBK=null,FIXWHO='',FIXSW=null;/* __sec13web */");
rep(" ['backupInfo','💾 Backup status',", " ['switchLog','👤 Who used Switch ID','Lists who opened whose ID, and every mail sent that way, in the last 30 days.',''],\n ['backupInfo','💾 Backup status',");
rep(" return h+'</section>'}\nfunction fixPress(kind){",
 " if(FIXSW){h+='<div class=\"atable\" style=\"margin-top:8px\"><table><thead><tr><th>When</th><th>Switch ID</th></tr></thead><tbody>'+\n  (FIXSW.length?FIXSW.map(x=>'<tr><td>'+esc(srvAgo(x.at))+'</td><td>'+esc(x.text)+'</td></tr>').join(''):'<tr><td colspan=\"2\">Nobody used Switch ID in the last 30 days</td></tr>')+'</tbody></table></div>';}\n return h+'</section>'}\nfunction fixPress(kind){");
rep("if(r.backup)FIXBK=r.backup;", "if(r.backup)FIXBK=r.backup;if(r.switchLog)FIXSW=r.switchLog;");
rep("APP_BUILD='2026-12-12-5'", "APP_BUILD='2026-12-13-1'");
fs.writeFileSync(F, s); console.log("patched");
