// 23 Dec 2026. Bug 11: any failure at start-up (no internet, 502) removed the sign-in. Now only the server saying it is
// invalid (401 / 403) does; otherwise a "Try again" screen keeps trying. Bug 12: the 45 s limit on the mail list now runs
// until the whole reply has been read, not only until it starts.
// node server/mailapp-b64.js decode && node server/patch-signin-slow-11-12.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-5"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__keepin11")) console.log("app already done"); else {
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("throw new Error('No internet connection — try again')}clearTimeout(_at);", "throw new Error('No internet connection — try again')}");
rep("error:r.status===524||r.status===504||r.status===502?'Server is slow (error '+r.status+')':'Server error '+r.status}));\n",
    "error:r.status===524||r.status===504||r.status===502?'Server is slow (error '+r.status+')':'Server error '+r.status}));\n clearTimeout(_at);if(_ac&&_ac.signal.aborted&&(!j||j.__bad||j.error))throw new Error('Server is slow - no answer in 45 seconds');   /* __whole12 */\n");
rep("sessionEnd(j.error);throw new Error(friendly(j.error||('Error '+r.status)))}", "sessionEnd(j.error);throw Object.assign(new Error(friendly(j.error||('Error '+r.status))),{status:r.status})}");
const a = s.indexOf(" api('boot').then(enterApp).catch("), z = s.indexOf("\n", a); if (a < 0) throw new Error("start-up call not found");
s = s.slice(0, a) + ` /* __keepin11: only the server can say the sign-in is invalid */
 let wait=5;const go=()=>api('boot').then(enterApp).catch(e=>{preClose();
  if(e.status===401||e.status===403){TOKEN='';try{localStorage.removeItem('rugs-token')}catch(x){logErr(x)}showLogin(/session|sign in/i.test(e.message)?'':e.message);return}
  logErr(e);document.body.classList.add('signedout');L.hidden=false;
  L.innerHTML=\`<div class="lgwrap"><div class="lgcard"><div class="lglogo"><img src="\${LOGO}" alt="Rugs Creation"><span>Rugs <em>Email</em></span></div><h1>Cannot connect</h1><p class="lgsub" role="status">\${esc(e.message)}. You are still signed in. Trying again in \${wait} seconds.</p><button type="button" class="btn pri lgbtn" data-bootretry>Try again now</button><button type="button" class="btn" data-bootout>Sign out</button></div></div>\`;
  let done=false;const again=()=>{if(done||!TOKEN)return;done=true;clearTimeout(tm);preShow();go()},tm=setTimeout(again,wait*1000);wait=Math.min(30,wait*2);
  L.querySelector('[data-bootretry]').onclick=again;L.querySelector('[data-bootout]').onclick=()=>{done=true;clearTimeout(tm);sessionEnd('')}});
 go()}` + s.slice(z + (s.slice(a, z).endsWith("}") ? 0 : 0));
rep("}catch(x){sessionEnd(x.message)}}", "}catch(x){if(x.status===401||x.status===403)sessionEnd(x.message);else toast('Could not switch back: '+x.message+' - try again')}}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B); }
/* the server half: a database that does not answer is "try again" (503), never "your session ended" */
const G = "server/local-server/rugs-mail.bundle.mjs"; let b = fs.readFileSync(G, "utf8");
for (const t of ['const { data: s } = await sb.from("rm_sessions").select("user_id,expires_at,switched_by").eq("token_hash", await tokHash(token)).maybeSingle();', 'const { data: u } = await sb.from("rm_users").select("*").eq("id", s.user_id).maybeSingle();'])
  if (!b.includes(t.replace("await ", "dbUp(await ").replace(/;$/, ");"))) { if (b.split(t).length !== 2) throw new Error("not found: " + t); b = b.replace(t, t.replace("= await ", "= dbUp(await ").replace(/;$/, ");")); }
fs.writeFileSync(G, b); fs.writeFileSync("server/local-server/version.txt", "2026-12-23-d");
