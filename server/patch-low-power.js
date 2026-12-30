/* patch-low-power.js - 30 Dec 2026. LOW-POWER MODE in the mail page (weak PCs such as HP 15 / i3 / 4 GB).
   The page already had a Light mode (window.LITE: 4 GB + 4 threads, or the PC health check, or the Boost button). This adds, on top of it:
   - the Windows app can tell the page "this PC is weak" (rzDesktop.lowPower.on, set by lowpower.js in the desktop app) -> Light mode on by itself
   - when Light mode is on: every web picture in a mail waits until it is near the screen (not only those with a stated size),
     no smooth scrolling (CSS and the two scrollIntoView calls), smaller history pages (200 conversations, not 500)
   - the Speed booster window says "Low-power mode: on (automatic)" and has the off switch; the choice is passed to the Windows app too
   Run:  node server/mailapp-b64.js decode   then   node server/patch-low-power.js   then   node server/mailapp-b64.js encode
   Exact-text replacements only (CRLF kept); a second run changes nothing. */
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, "..", ".tmp", "email.html");
let s = fs.readFileSync(f, "utf8"), n = 0;
function rep(a, b, all) {
  if (s.includes(b)) return;                                // already done
  if (!s.includes(a)) throw new Error("text not found: " + a.slice(0, 80));
  s = all ? s.split(a).join(b) : s.replace(a, () => b); n++;
}

/* 1. the Windows app's own answer joins the automatic rule; remember if the choice is automatic */
rep("window.LITE=lo==='1'?true:lo==='0'?false:(dm<=4&&hc<=4);",
  "var dk=false;try{dk=!!(window.rzDesktop&&window.rzDesktop.lowPower&&window.rzDesktop.lowPower.on)}catch(e){dk=false}\n" +
  " window.LITE=lo==='1'?true:lo==='0'?false:((dm<=4&&hc<=4)||dk);window.LITE_AUTO=(lo!=='1'&&lo!=='0');window.LITE_DESK=dk; /* __lowpower 30 Dec 2026 */");

/* 2. no smooth scrolling in Light mode */
rep(".lite .cmenu,.lite .dlg{border:1px solid #c8c8c8}", ".lite,.lite *{scroll-behavior:auto!important}.lite .cmenu,.lite .dlg{border:1px solid #c8c8c8}");
rep("matches?'auto':'smooth'", "matches||window.LITE?'auto':'smooth'", true);

/* 3. every web picture waits until it is near the screen in Light mode (the size check stays for everybody else) */
rep("||!/\\bwidth\\s*=\\s*[\"']?\\d/i.test(t)||!/\\bheight\\s*=\\s*[\"']?\\d/i.test(t))return t;return t.replace(/^<img\\b/i,'<img loading=\"lazy\" decoding=\"async\"')",
  "||(!window.LITE&&(!/\\bwidth\\s*=\\s*[\"']?\\d/i.test(t)||!/\\bheight\\s*=\\s*[\"']?\\d/i.test(t))))return t;return t.replace(/^<img\\b/i,'<img loading=\"lazy\" decoding=\"async\"')");

/* 4. smaller history pages in Light mode (the end-of-mailbox test uses the same number) */
rep("const r=await api('more',{box,before:st.cur,limit:500});", "const r=await api('more',{box,before:st.cur,limit:window.LITE?200:500});");
rep("if(got.length<500){st.done=true;st.recent=true;break}", "if(got.length<(window.LITE?200:500)){st.done=true;st.recent=true;break}");

/* 5. the Speed booster window: the Low-power line and its off switch (also told to the Windows app) */
rep("+(lite?'<p class=\"lead\" style=\"margin:6px 0 0\">Light mode is already on.</p>':''),",
  "+'<p class=\"lead\" id=\"lpLine\" style=\"margin:8px 0 0\"><b>Low-power mode: '+(lite?'on'+(window.LITE_AUTO?' (automatic)':' (chosen)'):'off')+'</b>'+(lite?'':' - press Boost now to turn it on')+'</p>',");
rep("(lite?'<button class=\"btn\" data-boff>Turn light mode off</button>':'')", "(lite?'<button class=\"btn\" data-boff>Turn low-power mode off</button>':'')");
rep("try{localStorage.setItem('rugs-lite','0')}catch(e){logErr(e)}toast('Light mode off - Rugs Email restarts');",
  "try{localStorage.setItem('rugs-lite','0')}catch(e){logErr(e)}try{window.rzDesktop&&rzDesktop.setLowPower&&rzDesktop.setLowPower('off')}catch(e){logErr(e)}toast('Low-power mode off - Rugs Email restarts (the Windows app finishes at its next start)');");
rep("try{localStorage.setItem('rugs-lite','1');localStorage.setItem('rugs-boost',", "try{window.rzDesktop&&rzDesktop.setLowPower&&rzDesktop.setLowPower('on')}catch(e){logErr(e)}try{localStorage.setItem('rugs-lite','1');localStorage.setItem('rugs-boost',");
rep("b.title='Speed booster - makes Rugs Email faster on this PC';", "b.title='Speed booster - makes Rugs Email faster on this PC. Low-power mode: '+(window.LITE?'on'+(window.LITE_AUTO?' (automatic)':' (chosen)'):'off');");

fs.writeFileSync(f, s); console.log("patch-low-power: " + n + " change(s)");
