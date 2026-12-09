import { createRequire } from "node:module"; const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_DIR||"/opt/npm-tools/node_modules/playwright");
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
const out = []; const ok = (n, c) => out.push((c ? "PASS " : "FAIL ") + n);
async function run(hide) {
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } }); const errs = []; p.on("pageerror", e => errs.push(String(e))); p.on("dialog", d => d.accept());
  await p.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
  await p.goto("file://"+new URL("../mail-app.html", import.meta.url).pathname); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    PEOPLE.length = 0; PEOPLE.push({ id: "1", name: "Jatin Munjal", dept: "tp", role: "Executive", active: true, perm: {} }, { id: "2", name: "Ashish Deshwal", dept: "tp", role: "Executive", active: true, perm: {} }, { id: "3", name: "Shubham Aneja", dept: "tp", role: "Manager", active: true, perm: {} });
    DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#f50" });
    ME = "3"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
    S.threads = [{ id: "teampulse@rugscreation.com:g1", box: "teampulse@rugscreation.com", dept: "tp", from: "Kelly", email: "kelly@turner-bianca.com", to: ["teampulse@rugscreation.com"], sub: "PO 1", owner: null, status: "new", folder: "inbox", unread: true, last: Date.now() - 600000, hist: [], msgs: [{ gid: "m1", from: "Kelly", email: "kelly@turner-bianca.com", at: Date.now() - 600000, text: "Dear Shubham, PO attached", dir: "in" }] }];
    window.__calls = []; window.api = api = (a, x) => { window.__calls.push([a, x]); if (a === "getSetting") return Promise.resolve({ value: { pins: {}, auto: [{ dom: "turner-bianca.com", uid: 1, who: "Jatin Munjal", n: 40, tot: 41, ok: true }] } }); if (a === "send" || a === "reply") return Promise.resolve({ ok: true, messageId: "gx", threadId: "g1" }); if (a === "shareMsg") return Promise.resolve({ shared: { ["teampulse@rugscreation.com|g1"]: { to: x.to, by: "3" } } }); return Promise.resolve({}); };
    view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    compose({ t: S.threads[0] });
  });
  await p.waitForTimeout(700);
  ok((hide ? "[hide] " : "[plain] ") + "no tick box in reply", await p.evaluate(() => !document.querySelector("#rzHideTeam")));
  ok((hide ? "[hide] " : "[plain] ") + "Send ▾ button next to Send", await p.evaluate(() => !!document.querySelector("#layer #rzSendHide")));
  await p.evaluate(() => { const L = document.getElementById("layer"); const ed = L.querySelector("#cb"); if (ed) { if ("value" in ed) ed.value = "Thanks, noted."; else ed.innerHTML = "Thanks, noted."; } });
  if (hide) { await p.click("#rzSendHide"); await p.waitForTimeout(200); await p.click(".rzshm button"); }
  else await p.evaluate(() => { const L = document.getElementById("layer"); ([...L.querySelectorAll("button")].find(b => /^\s*Send\s*$/.test(b.textContent)) || L.querySelector("[data-send]")).click(); });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ owner: S.threads[0].owner, share: window.__calls.filter(c => c[0] === "shareMsg").map(c => c[1].to), sent: window.__calls.filter(c => c[0] === "send" || c[0] === "reply").length }));
  ok((hide ? "[hide] " : "[plain] ") + "sent once", r.sent === 1);
  ok((hide ? "[hide] " : "[plain] ") + (hide ? "Shubham keeps it (hidden)" : "Jatin (buyer's person) owns it"), r.owner === (hide ? "3" : "1"));
  ok((hide ? "[hide] " : "[plain] ") + (hide ? "not shown to anyone" : "shown to Jatin only"), hide ? r.share.length === 0 : (r.share.length === 1 && r.share[0].join() === "1"));
  ok((hide ? "[hide] " : "[plain] ") + "no page errors", errs.length === 0);
  
  await p.close();
}
await run(false); await run(true); await b.close(); console.log(out.join("\n"));
