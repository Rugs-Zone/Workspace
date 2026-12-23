// 23 Dec 2026, bug 14: when the sign-in ended, the WhatsApp code screen stayed on top of the sign-in page for ever.
// node server/mailapp-b64.js decode && node server/patch-otp-screen-14.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-6"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__otpend14")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("function sessionEnd(msg){TOKEN='';", "function sessionEnd(msg){/* __otpend14: the code screen belongs to the sign-in that just ended */document.getElementById('otpBox')?.remove();window.__otpP=null;TOKEN='';");
rep("say('Code sent to WhatsApp'+(r.last4?' ending '+r.last4:'')+'. It works for 5 minutes.')}catch(e){say(e.message,1)}};",
    "say('Code sent to WhatsApp'+(r.last4?' ending '+r.last4:'')+'. It works for 5 minutes.')}catch(e){if(e.status===401||e.status===403)sessionEnd(e.message);else say(e.message,1)}};");
rep("}catch(e){say(e.message,1);G.disabled=false;G.textContent='Unlock';C.select()}};",
    "}catch(e){if(e.status===401||e.status===403){sessionEnd(e.message);return}say(e.message,1);G.disabled=false;G.textContent='Unlock';C.select()}};");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
