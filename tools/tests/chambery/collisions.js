/* Essaie de traverser les façades de toute la ville : à pied (marche, course, saut) et en voiture à pleine vitesse. */
const run=require('./h.js');
run(async h=>{await h.play();
 const r=await h.p.evaluate(()=>{
  const W=G.world,CA=G.carte,libre=(x,z,m)=>{for(const b of W.near(x,z,1)){if(b.h>.55&&b.y0===undefined&&W.dedans(b,x,z,m))return false;}return true;};
  /* la vérité : les emprises pleines au sol (carte, plus la rue de départ), calculées à part des volumes */
  const verite=[];for(const o of G.CARTE.b){if(o[0]<20)continue;/* en dessous de 2 m, on saute par-dessus */const rr=o[2].map(CA.metres),parts=G.rue.decoupe(rr);
   if(parts){for(const p of parts)verite.push(p);}else if(o[3]){for(const a of o[3])verite.push(a.map(CA.metres));}else verite.push(rr);}
  for(const e of(G.bati.emprises||[]))verite.push(e);
  const C=20,gr=new Map();for(const p of verite){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<p[0].length;i+=2){x0=Math.min(x0,p[0][i]);x1=Math.max(x1,p[0][i]);z0=Math.min(z0,p[0][i+1]);z1=Math.max(z1,p[0][i+1]);}
   for(let i=Math.floor(x0/C);i<=Math.floor(x1/C);i++)for(let j=Math.floor(z0/C);j<=Math.floor(z1/C);j++){const k=i*1000+j;(gr.get(k)||gr.set(k,[]).get(k)).push(p);}}
  const dans=(x,z)=>{for(const p of gr.get(Math.floor(x/C)*1000+Math.floor(z/C))||[])if(CA.dansPoly(p,x,z)&&CA.bord(p,x,z).d>.05)return true;return false;};
  const points=pas=>{const o=[];for(const p of verite)for(const a of p){for(let i=0;i<a.length;i+=2){const j=(i+2)%a.length,ax=a[i],az=a[i+1],bx=a[j],bz=a[j+1],l=Math.hypot(bx-ax,bz-az);if(l<.3)continue;
       let nx=(bz-az)/l,nz=-(bx-ax)/l;const mx=(ax+bx)/2,mz=(az+bz)/2;if(CA.dansPoly(p,mx+nx*.1,mz+nz*.1)){nx=-nx;nz=-nz;}
       const n=Math.max(1,Math.round(l/pas));for(let k=0;k<n;k++){const t=(k+.5)/n;o.push([ax+(bx-ax)*t,az+(bz-az)*t,nx,nz]);}o.push([ax,az,nx,nz]);}}return o;};
  const R=rng(7),out={pied:0,piedEssais:0,saut:0,auto:0,autoEssais:0,ex:[]};
  for(const[px,pz,nx,nz]of points(2.5)){if(px<8||pz<8||px>1592||pz>1592)continue;
   for(const[v,y,mode]of[[3,0,'marche'],[8,0,'course'],[8,1.15,'saut']]){let x=px+nx*1.3,z=pz+nz*1.3;if(!libre(x,z,.32)||dans(x,z))continue;out.piedEssais++;
    const a=Math.atan2(-nx,-nz)+(R()-.5)*2.4;const dt=mode==='marche'?1/30:.05;
    for(let i=0;i<(mode==='marche'?40:30);i++){const q={x:x+Math.sin(a)*v*dt,z:z+Math.cos(a)*v*dt};W.collide(q,.32,y,{x,z});x=q.x;z=q.z;
     if(dans(x,z)){if(mode==='saut')out.saut++;else out.pied++;if(out.ex.length<12)out.ex.push([mode,Math.round(px),Math.round(pz),Math.round(x),Math.round(z)]);break;}}}}
  const def=G.veh('fauve'),len=4.4,wid=1.9,off=len/2-1;
  for(const[px,pz,nx,nz]of points(7)){if(px<8||pz<8||px>1592||pz>1592)continue;
   const a=Math.atan2(-nx,-nz)+(R()-.5)*1.8,x=px+nx*(len/2+1.6),z=pz+nz*(len/2+1.6);const fx=Math.sin(a),fz=Math.cos(a);
   if(![off,0,-off].every(k=>libre(x+fx*k,z+fz*k,1.0)&&!dans(x+fx*k,z+fz*k))||W.isWater(x,z))continue;out.autoEssais++;
   const c={x,z,ang:a,vx:fx*def.vmax,vz:fz*def.vmax,speed:def.vmax,def,v:{len,wid},cool:0};G.phys.reset(c);
   for(let i=0;i<30;i++){G.phys.step(c,{th:1,st:(R()-.5)*.3,brake:false,vmax:def.vmax},[],.05);
    const s=Math.sin(c.ang),k=Math.cos(c.ang);if([off,0,-off].some(u=>dans(c.x+s*u,c.z+k*u))){out.auto++;if(out.ex.length<24)out.ex.push(['auto',Math.round(px),Math.round(pz),Math.round(c.x),Math.round(c.z)]);break;}}}
  /* contre-épreuve : on glisse toujours le long des façades (pas de mur collant) */
  out.glisse=0;out.colle=0;for(const[px,pz,nx,nz]of points(9)){let x=px+nx*.4,z=pz+nz*.4;if(px<8||pz<8||px>1592||pz>1592||!libre(x,z,.3)||!libre(x-nz*3,z+nx*3,.5)||!libre(x+nx*.5-nz*1.5,z+nz*.5+nx*1.5,.5))continue;
   const dx=(-nz-nx)*.707,dz=(nx-nz)*.707,x0=x,z0=z;for(let i=0;i<30;i++){const q={x:x+dx*4/30,z:z+dz*4/30};W.collide(q,.32,0,{x,z});x=q.x;z=q.z;}
   if((x-x0)*-nz+(z-z0)*nx>1.4)out.glisse++;else out.colle++;}
  return out;});
 console.log(JSON.stringify(r));
 /* de bout en bout avec le vrai jeu (commandes, saut, escalade) sur des façades tirées au hasard */
 const e=await h.p.evaluate(()=>{const W=G.world,CA=G.carte,g=G.game,P=g.P,R=rng(99);let n=0,ko=0,ex=[];
  const bats=G.CARTE.b.filter(o=>!o[3]&&o[0]>=40&&!G.rue.decoupe(o[2].map(CA.metres)));
  while(n<250){const o=bats[R()*bats.length|0],p=o[2].map(CA.metres),a=p[0],i=(R()*a.length/2|0)*2,j=(i+2)%a.length,l=Math.hypot(a[j]-a[i],a[j+1]-a[i+1]);if(l<2)continue;
   let nx=(a[j+1]-a[i+1])/l,nz=-(a[j]-a[i])/l;const mx=(a[i]+a[j])/2,mz=(a[i+1]+a[j+1])/2;if(CA.dansPoly(p,mx+nx*.1,mz+nz*.1)){nx=-nx;nz=-nz;}
   const x=mx+nx*1.5,z=mz+nz*1.5;if(x<8||z<8||x>1592||z>1592||W.isWater(x,z)||W.near(x,z,1)&&[...W.near(x,z,1)].some(b=>b.h>.55&&b.y0===undefined&&W.dedans(b,x,z,.35)))continue;n++;
   g.tp(x,z);g.cam.yaw=Math.atan2(-nx,-nz);g.cam.drag=0;
   for(let k=0;k<30;k++){g.input.my=-1;g.input.mx=0;if(k%12===0)g.input.jump=true;G.debug.step(1/30);g.cam.yaw=Math.atan2(-nx,-nz);
    if(CA.dansPoly(p,P.x,P.z)&&CA.bord(p,P.x,P.z).d>.1&&P.y<2.5){ko++;if(ex.length<8)ex.push([Math.round(x),Math.round(z),+P.y.toFixed(1)]);break;}}
   g.input.my=0;P.climb=null;}
  return{essais:n,traverses:ko,ex};});
 console.log('jeu',JSON.stringify(e));});
