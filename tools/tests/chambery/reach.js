/* depuis le départ : chaque lieu, personnage, point de mission doit être atteignable à pied ; en voiture pour ceux qu'on visite au volant */
require('./h.js')(async h=>{await h.play();await h.run(1);
 console.log(await h.p.evaluate(()=>{const W=G.world,PT=G.CARTE.pts,E=.75,N=Math.ceil(1600/E),out=[];
  const inonde=(r)=>{const vu=new Uint8Array(N*N),libre=new Int8Array(N*N),ok=i=>{if(libre[i])return libre[i]>0;const x=(i%N+.5)*E,z=((i/N|0)+.5)*E,q={x,z};let f=!W.isWater(x,z)&&x>2&&z>2&&x<1598&&z<1598;if(f){W.collide(q,r,0);f=Math.hypot(q.x-x,q.z-z)<.02;}libre[i]=f?1:-1;return f;};
   const d=(PT.depart[1]/E|0)*N+(PT.depart[0]/E|0),file=[d];vu[d]=1;for(let k=0;k<file.length;k++){const i=file[k];for(const j of[i-1,i+1,i-N,i+N])if(j>=0&&j<N*N&&!vu[j]&&ok(j)){vu[j]=1;file.push(j);}}
   return{vu,n:file.length,pres:(x,z,d)=>{for(let a=-d;a<=d;a+=E)for(let b=-d;b<=d;b+=E){if(a*a+b*b>d*d)continue;const i=((z+b)/E|0)*N+((x+a)/E|0);if(vu[i])return true;}return false;}};};
  const pied=inonde(.33),auto=inonde(1.05);out.push('cases à pied '+pied.n+', en voiture '+auto.n);
  const cibles=[];for(const id in W.PLACES){const p=W.PLACES[id];cibles.push(['lieu '+id,p.x,p.z,1.5,8]);}
  for(const k in PT){const v=PT[k];if(k==='garage')continue;const l=typeof v[0]==='number'?[v]:v;l.forEach(([x,z],i)=>{const eau=['caisses','peche','quais','canard','bouteille'].includes(k)||k==='puces'&&W.eauBateau(x,z);if(!eau&&k!=='ovni')cibles.push(['PT.'+k+' '+i,x,z,k==='puces'?2.5:2,0]);});}
  for(const m of G.story.MAIN.concat(G.story.TEAM))for(const s of m.steps)if(s.at&&typeof s.at!=='string')cibles.push([m.id+':'+s.t,s.at[0],s.at[1],2,s.t==='park'||s.t==='steal'?8:0]);
  for(const l of W.ladders)cibles.push(['échelle',l.x,l.z,1.5,0]);
  for(const c of G.game.cars)if(c.kind==='parked'&&c.def.type!=='boat')cibles.push(['garé '+c.def.id,c.x,c.z,3,6]);
  for(const[n,x,z,dp,dv]of cibles){if(!pied.pres(x,z,dp))out.push('À PIED non : '+n+' '+x.toFixed(0)+','+z.toFixed(0)+(W.isWater(x,z)?' (eau)':''));if(dv&&!auto.pres(x,z,dv))out.push('EN VOITURE non : '+n+' '+x.toFixed(0)+','+z.toFixed(0));}
  /* les balises de la course et les objets doivent être hors des murs et au sec */
  for(const[x,z]of PT.allees){const q={x,z};W.collide(q,.33,0);if(Math.hypot(q.x-x,q.z-z)>.3)out.push('allée dans un mur '+x+','+z);}
  for(const c of G.game.cars)if(c.def.type==='boat'&&!W.eauBateau(c.x,c.z))out.push('bateau à sec '+c.x.toFixed(0)+','+c.z.toFixed(0));
  out.push(cibles.length+' cibles vérifiées');return out.join('\n');}));
},{});
