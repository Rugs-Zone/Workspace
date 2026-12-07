/* test-share-mail.mjs - 7 Dec 2026: manager shares a conversation with chosen members. Headless Chrome on the built app. */
import path from "node:path";import {fileURLToPath} from "node:url";import {createRequire} from "node:module";
const __dirname=path.dirname(fileURLToPath(import.meta.url));const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PWCORE||"/home/claude/.npm-global/lib/node_modules/@playwright/mcp/node_modules/playwright-core");
const PAGE="file://"+path.join(__dirname,"..","mail-app.html");
let pass=0,fail=0;const ck=(n,g,w)=>{const ok=g===w;console.log((ok?"  PASS  ":"  FAIL  ")+n+(ok?"":"  (got "+JSON.stringify(g)+", wanted "+JSON.stringify(w)+")"));ok?pass++:fail++};
const b=await chromium.launch({executablePath:"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"]});
const page=await b.newPage({viewport:{width:1280,height:900}});const errs=[];page.on("pageerror",e=>errs.push(String(e.message||e)));
await page.addInitScript(()=>{try{localStorage.setItem("rugs-maint-ok","1")}catch(e){}});
await page.goto(PAGE,{waitUntil:"domcontentloaded"});await page.waitForTimeout(900);
const r=await page.evaluate(()=>{
 PEOPLE.length=0;PEOPLE.push(
  {id:"abhi",name:"Abhishek K",login:"a@x.com",dept:"ta",role:"Executive",active:true,perm:{}},
  {id:"imran",name:"Imran K",login:"i@x.com",dept:"ta",role:"Executive",active:true,perm:{}},
  {id:"jag",name:"Jagjit Singh",login:"j@x.com",dept:"ta",role:"Manager",active:true,perm:{}},
  {id:"adm",name:"Admin",login:"m@x.com",dept:"mkt",role:"Admin",active:true,perm:{}});
 DEPTS.length=0;DEPTS.push({id:"ta",name:"Team Alpha",box:"teamalpha@",color:"#f50"},{id:"mkt",name:"Mkt",box:"marketing@",color:"#73d"});
 const D=h=>Date.parse("2026-12-07T"+h+":00:00+05:30");
 const ms=[{gid:"g1",from:"Buyer",email:"b@buyer.com",at:D("10"),body:"hello",to:"teamalpha@rugscreation.com",cc:"",by:"",ours:false,atts:[],files:[],sig:"",raw:""}];
 S.threads=[{id:"ta:abc123",box:"teamalpha@rugscreation.com",dept:"ta",from:"Buyer",email:"b@buyer.com",sub:"PO",pre:"hello",last:D("10"),owner:"abhi",status:"open",folder:"inbox",unread:false,hist:[],cats:[],flag:0,pinned:0,full:true,msgs:ms}];
 S.settings={};app="mail";const lg=document.getElementById("login");if(lg)lg.hidden=true;document.body.classList.remove("signedout");
 const o={};
 ME="imran";o.beforeSee=seeMine(S.threads[0]);
 S.settings.shared_msgs={"teamalpha@rugscreation.com|abc123":{by:"jag",at:"x",to:["imran"]}};
 o.afterSee=seeMine(S.threads[0]);ME="abhi";o.ownerSee=seeMine(S.threads[0]);
 ME="imran";o.ownerUnchanged=S.threads[0].owner;
 o.rowTag=/Shared by Jagjit/.test(rowHTML(S.threads[0]));
 ME="jag";window.api=async(a,p)=>{window.__call={a,p};return {ok:true,shared:{"teamalpha@rugscreation.com|abc123":{by:"jag",at:"x",to:p.to}}}};
 rzShareAsk(S.threads[0]);
 o.dlg=!!document.querySelector('[aria-label="Share this mail"]');
 o.boxes=document.querySelectorAll('.shP').length;
 return o});
ck("member does not see a taken conversation before sharing",r.beforeSee,false);
ck("shared member sees it",r.afterSee,true);
ck("owner unchanged",r.ownerUnchanged,"abhi");
ck("row says Shared by Jagjit",r.rowTag,true);
ck("pop-up opens for the manager",r.dlg,true);
ck("pop-up lists team members except me and admin",r.boxes,2);
await page.click('#shAll');await page.click('#shGo');await page.waitForTimeout(300);
const c=await page.evaluate(()=>({call:window.__call,gone:!document.querySelector('[aria-label="Share this mail"]')}));
ck("server asked only with the not-yet-shared member (imran was already shared)",JSON.stringify(c.call.p.to.sort()),JSON.stringify(["abhi"]));
ck("action name",c.call.a,"shareMsg");ck("pop-up closed",c.gone,true);
ck("no page errors",errs.length,0);if(errs.length)console.log(errs);
console.log(pass+" passed, "+fail+" failed");await b.close();process.exit(fail?1:0);
