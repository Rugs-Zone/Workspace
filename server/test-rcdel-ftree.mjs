import { createRequire } from "node:module";
/* 10 Dec 2026: right-click Delete = one mail only (__rcdel), folders inside the Inbox with subfolders (__ftree), slow-PC loops (__slowpc3).
   Opens mail-app.html with a faked server. Run: node server/test-rcdel-ftree.mjs   (SLOW=1 for slow-PC mode) */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PW = process.env.PW_DIR || ["/opt/node22/lib/node_modules/playwright", "/opt/npm-tools/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const SLOW = process.env.SLOW === "1";
const out=[]; const ok=(n,c,w)=>out.push((c?"PASS ":"FAIL ")+n+(c?"":" :: "+w));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs=[]; page.on("pageerror", e=>errs.push(String(e))); const dialogs=[]; page.on("dialog", async d=>{dialogs.push(d.message().slice(0,80)); await d.accept();});
await page.addInitScript((slow)=>{ try{localStorage.setItem("rugs-maint-ok","1"); localStorage.setItem("rugs-slowpc", slow?"1":"0");}catch(e){} }, SLOW);
await page.goto("file:///" + path.join(ROOT, process.env.APP || "mail-app.html").replace(/\\/g,"/").replace(/^\//,""), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
await page.evaluate(() => {
  PEOPLE.length=0; PEOPLE.push({ id:"jatin", name:"Jatin", login:"jatin@x.com", dept:"tp", role:"Manager", active:true, perm:{delete:true} });
  DEPTS.length=0; DEPTS.push({ id:"tp", name:"Team Pulse", box:"teampulse@", color:"#ff5001" });
  ME="jatin"; window.__liveReady=true; document.getElementById("login").hidden=true; document.body.classList.remove("signedout");
  const th=[]; for(let k=1;k<=10;k++){const at=Date.now()-k*3600000*3,msgs=[];for(let i=0;i<2;i++)msgs.push({gid:"g"+k+"_"+i,from:i%2?"Jatin":"Buyer "+k,email:"b@x.com",at:at+i,subject:"PO "+k,body:"hi",atts:[],files:[],ours:!!(i%2),by:i%2?"jatin":""});
   th.push({id:"tp:"+k,box:"teampulse@rugscreation.com",dept:"tp",from:"Buyer "+k,email:"b@x.com",to:[],sub:"PO "+k,pre:"hello",last:at,owner:"jatin",status:"open",folder:"inbox",unread:false,hist:[],cats:[],flag:0,pinned:0,full:false,msgs});}
  th[9].folder="Buyers/HM";
  S.threads=th; S.prefs={...(S.prefs||{}),folders:["Buyers","Samples","Buyers/HM"]}; view={type:"box",dept:"tp",folder:"inbox"}; app="mail";
  window.__apiLog=[]; window.api=api=function(a,b){window.__apiLog.push([a,b]); if(a==="hideMsg")return Promise.resolve({hidden:{}}); return Promise.resolve({ok:true,value:null,threads:[],msgs:[],n:0});};
  render();
});
await page.waitForTimeout(500);
// --- folders tree
const order = await page.evaluate(()=>{const g=document.querySelector('#folders .fi[data-f="inbox"][data-box]').parentNode;return [...g.children].map(c=>{const f=c.matches('.fi')?c:c.querySelector('.fi');return f?(f.dataset.userf?('U:'+f.dataset.userf+'|'+f.querySelector('.lbl').textContent+'|'+c.style.paddingLeft):(f.dataset.f||'x')):'-'}).join(' , ')});
console.log(order);
ok("own folders sit right under Inbox, subfolder nested", /inbox , U:Buyers\|Buyers\|18px , U:Buyers\/HM\|HM\|34px , U:Samples\|Samples\|18px , (wsnotif , )?sent/.test(order), order);
// right-click Buyers -> New subfolder
await page.click('#folders .fi[data-userf="Buyers"]',{button:'right'}); await page.waitForTimeout(100);
const items = await page.evaluate(()=>[...document.querySelectorAll('.cmenu.fmenu button')].map(b=>(b.dataset.fm||'x:'+b.dataset.fmx)+(b.disabled?'(d)':'')).join(','));
console.log(items); ok("folder menu has New subfolder + tree actions", items.includes('x:sub')&&items.includes('x:ren')&&items.includes('x:del'), items);
await page.click('.cmenu.fmenu [data-fmx="sub"]'); await page.waitForTimeout(100);
await page.fill('#av1','Zara'); await page.click('[data-ok]'); await page.waitForTimeout(200);
let fl = await page.evaluate(()=>S.prefs.folders.join(','));
ok("subfolder made inside Buyers", fl==="Buyers,Buyers/Zara,Samples,Buyers/HM", fl);
// rename Buyers -> Clients
await page.click('#folders .fi[data-userf="Buyers"]',{button:'right'}); await page.waitForTimeout(100);
await page.click('.cmenu.fmenu [data-fmx="ren"]'); await page.waitForTimeout(100);
await page.fill('#av1','Clients'); await page.click('[data-ok]'); await page.waitForTimeout(200);
fl = await page.evaluate(()=>S.prefs.folders.join(',')+' / '+S.threads[9].folder);
ok("rename takes subfolders and their mail", fl==="Clients,Clients/Zara,Samples,Clients/HM / Clients/HM", fl);
// move Samples up (sibling swap)
await page.click('#folders .fi[data-userf="Samples"]',{button:'right'}); await page.waitForTimeout(100);
await page.click('.cmenu.fmenu [data-fmx="up"]'); await page.waitForTimeout(200);
fl = await page.evaluate(()=>S.prefs.folders.join(','));
ok("move up swaps with the folder above at the same level", fl==="Samples,Clients/Zara,Clients,Clients/HM", fl);
// delete Clients (with subfolders)
await page.click('#folders .fi[data-userf="Clients"]',{button:'right'}); await page.waitForTimeout(100);
await page.click('.cmenu.fmenu [data-fmx="del"]'); await page.waitForTimeout(200);
const dlgTxt = await page.evaluate(()=>document.querySelector('#layer')?.innerText.slice(0,200)||'');
console.log('dlg:',dlgTxt.replace(/\n/g,' | '));
await page.evaluate(()=>{const b=[...document.querySelectorAll('#layer button')].find(b=>/delete|yes|ok/i.test(b.textContent)&&!/cancel/i.test(b.textContent));if(b)b.click()});
await page.waitForTimeout(200);
fl = await page.evaluate(()=>S.prefs.folders.join(',')+' / '+S.threads[9].folder);
ok("delete folder removes subfolders, mail back to Inbox", fl==="Samples / inbox", fl);
// --- right-click delete one mail
await page.evaluate(()=>{view={type:"box",dept:"tp",folder:"inbox"};render()}); await page.waitForTimeout(200);
const row = '.list .m[data-open="tp:2"]';
const MI = await page.evaluate(()=>document.querySelector('.list .m[data-open="tp:2"]').dataset.mi??'none'); console.log('row mi',MI);
await page.click(row,{button:'right'}); await page.waitForTimeout(150);
const cm = await page.evaluate(()=>[...document.querySelectorAll('.cmenu button')].map(b=>b.dataset.cm+'='+b.textContent.trim()).filter(x=>/del/.test(x)).join(' ; '));
console.log(cm);
ok("right-click: Delete (this mail) comes before Delete whole conversation", /^delmsg=🗑 Delete ; del=🗑 Delete whole conversation \(2 mails\)/.test(cm), cm);
await page.click('.cmenu [data-cm="delmsg"]'); await page.waitForTimeout(300);
const res = await page.evaluate(()=>({mi:document.querySelector('.list .m[data-open="tp:2"]')?.dataset.mi??"1",n:S.threads.find(t=>t.id==='tp:2').msgs.length, call:JSON.stringify(window.__apiLog.filter(x=>x[0]==='hideMsg')), undo:!!document.querySelector('.undobar'), cmenu:!!document.querySelector('.cmenu')}));
ok("only the newest mail deleted, no question, Undo shown", res.n===1 && res.call.includes('"gmailId":"g2_'+(MI==='none'?'1':MI)+'"') && res.undo && dialogs.length===0, JSON.stringify(res)+' dialogs='+dialogs);
await page.click('.undobar button'); await page.waitForTimeout(300);
const back = await page.evaluate(()=>S.threads.find(t=>t.id==='tp:2').msgs.length);
ok("Undo brings it back", back===2, back);
ok("slow mode as asked", await page.evaluate(()=>!!window.SLOW_PC)===SLOW, 'SLOW_PC mismatch');
ok("no page errors", errs.length===0, errs.join(' | ').slice(0,400));
console.log(out.join("\n")); await browser.close(); process.exit(out.some(x=>x.startsWith("FAIL"))?1:0);
