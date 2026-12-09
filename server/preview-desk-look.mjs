import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/opt/npm-tools/node_modules/playwright");
const FILE = process.env.APP||"/home/claude/workspace/mail-app.html";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args:["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs=[];page.on("pageerror",e=>errs.push(String(e)));
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + FILE, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} },{ id: "ashish", name: "Ashish Deshwal", login: "ashish@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady=true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  const th=[]; for (let k=1;k<=40;k++){const at=Date.now()-k*3600000*3,msgs=[];for(let i=0;i<2;i++)msgs.push({gid:"g"+k+"_"+i,from:i%2?"Jatin":"Buyer "+k,email:i%2?"teampulse@rugscreation.com":"b"+k+"@buyer.com",at:at+i,subject:"PO "+k,to:"teampulse@rugscreation.com",cc:"",body:"Please confirm PO "+k+" zipper count and the shipping date, also the carton marks for the next lot.",atts:[],files:[],light:true,ours:!!(i%2),by:i%2?"jatin":""});
   th.push({id:"tp:"+k,box:"teampulse@rugscreation.com",dept:"tp",from:"Buyer "+k,email:"b"+k+"@buyer.com",to:["teampulse@rugscreation.com"],sub:"PO "+(170000+k)+" zipper and carton marks",pre:"hello",last:at,owner:k%3?"jatin":null,status:"open",folder:"inbox",unread:!(k%3),hist:[],cats:[],flag:0,pinned:0,full:false,msgs})}
  S.threads=th; view={type:"box",dept:"tp",folder:"inbox"}; app="mail"; render();
});
await page.waitForTimeout(800);
const LOOK=require("process.env.DESK_UI||"/home/claude/desk/ui.js"").JS;await page.evaluate(LOOK);await page.waitForTimeout(1500);
const args=process.argv.slice(2);
for(const a of args){const [k,v]=a.split("=");await page.evaluate(([k,v])=>{const x={...LV(),[k]:isNaN(+v)?v:+v};S.prefs={...S.prefs,lv:x};applyLV();render()},[k,v]);}
await page.waitForTimeout(500);
await page.evaluate(()=>{const d=document.createElement('div');d.id='rz-save';d.textContent='Saving mail on this PC: 418 of 1599, about 51 min left';document.body.appendChild(d)});await page.waitForTimeout(1200);
console.log(await page.evaluate(()=>{const c=document.getElementById('rzCmd');return c.scrollWidth+'/'+c.clientWidth}));await page.click('#rzCmd [data-c="rztags"]').catch(e=>console.log('tags',e.message.slice(0,60)));await page.waitForTimeout(300);
await page.screenshot({path:"/home/claude/olk/desk-ribbon2.png"});await page.keyboard.press("Escape");
await page.click('#rzTabs [data-t="folder"]').catch(e=>console.log('folder',e.message.slice(0,60)));await page.waitForTimeout(1000);await page.screenshot({path:"/home/claude/olk/desk-folder.png"});
console.log(await page.evaluate(()=>[...document.querySelectorAll('#rzCmd .rzg')].map(g=>g.dataset.g+'('+g.querySelectorAll('button').length+')').join(' ')));
console.log("errors:",errs.length?errs.slice(0,3):"none", "classes:", await page.evaluate(()=>document.body.className));
await browser.close();
