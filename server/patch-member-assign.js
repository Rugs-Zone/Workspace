const fs=require('fs');const f=process.argv[2]||'.tmp/email.html';let s=fs.readFileSync(f,'utf8');
if(s.includes('__memberassign')){console.log('already');process.exit(0)}
const a="${can('assign')&&!ro?ownerSelect(t):";
if(s.split(a).length!==2)throw new Error('anchor');
s=s.replace(a,"${(can('assign')||memberCanPick(t))&&!ro?ownerSelect(t):");
s+=`\n<script>/* __memberassign:start 8 Dec 2026: any active team member can change the owner to a colleague of the SAME team (server already allows it) */\nfunction memberCanPick(t){try{const p=who(ME);return !!p&&p.active!==false&&!!t&&String(t.dept)===String(p.dept)}catch(e){return false}}\n/* __memberassign:end */</script>\n`;
fs.writeFileSync(f,s);console.log('patched');
