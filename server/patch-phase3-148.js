/* Phase 3 #148: the opening page (boot) had no deadline. It now has the same 45 s as list/more/find; the existing 'Cannot connect - you are still signed in - trying again' screen handles the error (no sign-out). */
const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__ph3-148')){console.log('already');process.exit(0)}
const a="const _ac=(/^(list|more|find)$/.test(action)/* __speed11 */";
if(!s.includes(a))throw new Error('anchor 148');
s=s.replace(a,"const _ac=(/^(list|more|find|boot)$/.test(action)/* __speed11 __ph3-148 */");
fs.writeFileSync(f,s);console.log('patched');
