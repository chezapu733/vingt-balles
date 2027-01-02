/* Relève les répliques écrites dans le jeu.   node tools/voix_extrait.js > repliques.json */
const fs=require('fs'),path=require('path'),J=path.join(__dirname,'..');
const cle=(who,text)=>{let h=2166136261;const s=who+'|'+text;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return(h>>>0).toString(36);};
const files=fs.readFileSync(J+'/index.html','utf8').match(/src="[^"]+\.js"/g).map(s=>s.slice(5,-1)).filter(f=>!f.startsWith('assets/')&&!/min\.js/.test(f));
const out=[],seen=new Set();
const add=(who,text)=>{if(who==='moi'){push('moi',text);push('moi_f',text);}else push(who,text);};
const push=(who,text)=>{const k=cle(who,text);if(!seen.has(k)){seen.add(k);out.push({k,who,text});}};
/* fin d'une chaîne commençant en i */
const chaine=(s,i)=>{const q=s[i];let j=i+1;while(j<s.length&&s[j]!==q){if(s[j]==='\\')j++;j++;}return j;};
for(const f of files){const s=fs.readFileSync(J+'/'+f,'utf8');
 const re=/(?:\bL\(\s*(['"])([a-z_0-9]+)\1\s*,|\bwho\s*:\s*(['"])([a-z_0-9]+)\3\s*,\s*text\s*:)/g;let m;
 while((m=re.exec(s))){const who=m[2]||m[4];let i=re.lastIndex,p=0;
  /* l'argument « texte » : jusqu'à la parenthèse ou l'accolade qui le ferme ; chaque chaîne entière (variantes a?b:c comprises) est une réplique */
  for(;i<s.length;i++){const c=s[i];
   if("'\"`".includes(c)){const j=chaine(s,i),lit=s.slice(i,j+1),avant=s.slice(0,i).trimEnd().slice(-1),apres=s.slice(j+1).trimStart()[0];
    if(p===0&&avant!=='+'&&apres!=='+'&&!(c==='`'&&lit.includes('${'))&&lit.length>14&&!/^=/.test(s.slice(j+1).trimStart())&&avant!=='='){add(who,eval(lit));}
    i=j;continue;}
   if(c==='('||c==='['||c==='{')p++;else if(c===')'||c===']'||c==='}'){if(!p)break;p--;}else if(c===','&&!p)break;}}}
process.stdout.write(JSON.stringify(out));
