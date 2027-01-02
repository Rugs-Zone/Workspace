/* Phase 3: #140 deleting a personal folder also clears the personal assignments that point to it (saved together with the list);
   #141 a personal-folder row of the NEWEST mail of an unread conversation shows unread. Run on .tmp/email.html */
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__ph3-140')){console.log('already');process.exit(0)}
const a="api('savePrefs',{prefs:p}).catch(function(e){toast('Not saved: '+e.message)});return}}catch(x){logErr(x,'pfold')}\n  return _sm.apply(this,arguments)};";
if(!s.includes(a))throw new Error('anchor 140');
const b="api('savePrefs',{prefs:p}).catch(function(e){toast('Not saved: '+e.message)});return}\n   /* __ph3-140: a deleted folder takes my personal moves into it with it, so a new folder of the same name starts empty; saved in ONE save */\n   if(Array.isArray(list)&&list.length<old.length){var gone=old.filter(function(o){return list.indexOf(o)<0}),m0=PF(),hit=Object.keys(m0).filter(function(k){return gone.indexOf(m0[k])>=0});\n    if(hit.length){var m2=Object.assign({},m0);hit.forEach(function(k){delete m2[k]});var p2={folders:list,pfold:m2};S.prefs=Object.assign({},S.prefs,p2);window.__pfv=(window.__pfv||0)+1;clearTimeout(_sv);api('savePrefs',{prefs:p2}).catch(function(e){toast('Not saved: '+e.message)});return}}\n  }catch(x){logErr(x,'pfold')}\n  return _sm.apply(this,arguments)};";
s=s.replace(a,b);
const c="p.unread=false;p.att=";
if(!s.includes(c))throw new Error('anchor 141');
s=s.replace(c,"p.unread=!!t.unread&&i===t.msgs.length-1/* __ph3-141 */;p.att=");
fs.writeFileSync(f,s);console.log('patched');
