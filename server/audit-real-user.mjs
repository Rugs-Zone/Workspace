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
const LOOK=require(process.env.DESK_UI||"/home/claude/desk/ui.js").JS;await page.evaluate(LOOK);await page.waitForTimeout(1500);
const args=process.argv.slice(2);
for(const a of args){const [k,v]=a.split("=");await page.evaluate(([k,v])=>{const x={...LV(),[k]:isNaN(+v)?v:+v};S.prefs={...S.prefs,lv:x};applyLV();render()},[k,v]);}
await page.waitForTimeout(500);

// stub the server so actions "succeed"
await page.evaluate(()=>{window.__apiLog=[];const _a=api;window.api=api=function(a,p){window.__apiLog.push(a);if(a==='send'||a==='reply')return Promise.resolve({ok:true,gid:'gx'+Date.now(),threadId:'tp:1'});return Promise.resolve({ok:true,value:null,threads:[],n:0})};});
let dialogs=[];page.on('dialog',async d=>{dialogs.push(d.type()+': '+d.message().slice(0,120));await d.accept()});
// open first conversation and reply like Team Pulse does
await page.evaluate(()=>open(S.threads[0].id));await page.waitForTimeout(800);
await page.evaluate(()=>{const t=S.threads[0];t.msgs[0].cc='shubham@rugscreation.com, vinay@rugscreation.com, ashish@rugscreation.com';compose({t:t,all:true})});await page.waitForTimeout(600);
await page.evaluate(()=>{const L=document.getElementById('layer');L.querySelector('#ct').value='kelly@turner-bianca.com';const cc=L.querySelector('#cc');if(cc)cc.value='shubham@rugscreation.com, vinay@rugscreation.com, ashish@rugscreation.com, dmm1@rugscreation.com';const ed=L.querySelector('#cb');ed.insertAdjacentHTML('afterbegin','<div>Hi Kelly, please find the PO details below. Regards</div>')});
await page.screenshot({path:"/home/claude/olk/audit-compose.png"});
let steps=[];
for(let i=0;i<5;i++){const st=await page.evaluate(()=>{const L=document.getElementById('layer');const w=L&&L.querySelector('.olwarn');const open=!!(L&&L.querySelector('#cb'));return {open, warn:w?w.innerText.replace(/\s+/g,' ').slice(0,200):''}});steps.push(st);if(!st.open)break;
 if(st.warn){await page.click('#layer [data-olany]');}else{await page.evaluate(()=>{const L=document.getElementById('layer');const b=[...L.querySelectorAll('button')].find(b=>b.offsetParent!==null&&/^\s*Send\s*$/.test(b.textContent));window.__sendBtn=b?b.outerHTML.slice(0,140):'none';if(b)b.click()});}await page.waitForTimeout(700);}
console.log(await page.evaluate(()=>window.__sendBtn));console.log(await page.evaluate(()=>[...document.querySelectorAll('[data-send]')].map(b=>b.outerHTML.slice(0,120)+' vis='+(b.offsetParent!==null)+' inLayer='+!!b.closest('#layer')).join('\n')));console.log(JSON.stringify({dialogs,steps,api:await page.evaluate(()=>window.__apiLog.filter(a=>/send|reply/.test(a)))},null,1));
await page.screenshot({path:"/home/claude/olk/audit-after-send.png"});
console.log("errors:",errs.length?errs.slice(0,3):"none", "classes:", await page.evaluate(()=>document.body.className));
await browser.close();
