// 24 Dec 2026, bug 66: the mail check swallowed its own errors, so "Folder updated" was shown even when it failed.
// node server/mailapp-b64.js decode && node server/patch-folder-updated-66.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-6"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__upd66")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 60)); s = s.replace(a, () => b); };
const i = s.indexOf("async function poll(){if(polling||syncing"), j = s.indexOf("/* __otp14 code box */", i); if (i < 0 || j < 0) throw new Error("poll not found");
let p = s.slice(i, j); const one = (a, b) => { if (p.split(a).length !== 2) throw new Error("in poll: " + a.slice(0, 50)); p = p.replace(a, () => b); };
one("||!window.__liveReady)return;polling=true;", "||!window.__liveReady)return null/* __upd66: did not run */;polling=true;");
one("if(!changed)return;", "if(!changed)return true;");
one("window.__pollSkip())return;", "window.__pollSkip())return true;");
one("scrollTo(0,ws)}}", "scrollTo(0,ws)}return true}");
one("catch(e){logErr(e)}finally{polling=false}}", "catch(e){logErr(e);return false}finally{polling=false}}");
s = s.slice(0, i) + p + s.slice(j);
rep(".then(function(){render();toast('Folder updated')})", ".then(function(ok){render();toast(ok===false?'Could not update — check the internet and try again':ok===null?'Still checking — try again in a moment':'Folder updated')})");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
