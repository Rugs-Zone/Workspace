// 24 Dec 2026, bug 105: the video / sound player kept its own copy of the file after the preview closed.
// node server/mailapp-b64.js decode && node server/patch-video-close-105.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-15"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__vid105")) { console.log("already done"); process.exit(0); }
const a = "m.style.maxWidth=m.style.maxHeight='100%';body.replaceChildren(m);return}";
if (s.split(a).length !== 2) throw new Error("not found exactly once");
s = s.replace(a, () => "m.style.maxWidth=m.style.maxHeight='100%';body.replaceChildren(m);\n  /* __vid105: when the preview goes, stop the player and give the memory back */\n  var gone=new MutationObserver(function(){if(ov.isConnected)return;gone.disconnect();try{var u=m.src;m.pause();m.removeAttribute('src');m.load();URL.revokeObjectURL(u)}catch(e){logErr(e)}});gone.observe(ov.parentNode,{childList:true});return}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
