/* Les lieux reconnaissables de Chambéry, ajoutés par-dessus les emprises de la carte. */
'use strict';
G.monuments=(()=>{
function build(K,O){const CA=G.carte,sur=(y,f)=>CA.poser(y,f),{obox,cyl,quad,rectPoly}=O,{col,addPoly,addBox,sign,LY}=K,M=G.carte.C.monu;
 const pierre=col('#cfc4ab'),claire=col('#e4dccb'),ardoise=col('#454b57'),bronze=col('#4f5f55'),gris=col('#8f9299'),or=col('#c9a227');

 /* la fontaine des Éléphants (fontaine.js) */
 G.fontaine.build(K,M.elephants[0],M.elephants[1]);

 /* ---------- château des ducs de Savoie : tours rondes à poivrière, donjon, Sainte-Chapelle ---------- */
 const tour=(x,z,r,h)=>sur(CA.alt(x,z),()=>{cyl(x,z,-4,h,r*1.06,r,12,col('#bfb298'),LY.stone);cyl(x,z,h-.5,h,r*1.18,r*1.18,12,claire);cyl(x,z,h,h+r*1.9,r*1.22,0,12,ardoise,LY.tiles);
  for(let y=4;y<h-2;y+=4.5)for(let k=0;k<4;k++){const a=k*1.5708+.6;obox(x+Math.sin(a)*r*1.0,z+Math.cos(a)*r*1.0,a,.55,.2,y,y+1.3,col('#262a33'));}
  addPoly([[...Array(12)].flatMap((_,i)=>{const a=i/12*6.2832;return[x+Math.cos(a)*r*1.06,z+Math.sin(a)*r*1.06];})],h,'monument').sol=CA.fixe;});
 tour(603,951,5.2,26);tour(636,1028,4.2,19);tour(618,1032,4.2,19);tour(556,1016,4.6,21);tour(662,1072,4.4,22);

 /* ---------- la butte : murs de soutènement, parapets et grand escalier (le relief est dans carte.js) ---------- */
 const moellon=[col('#b5a58a'),col('#c0b197'),col('#a6977d'),col('#c9bba0'),col('#ae9c7e')],mortier=col('#8f836e'),couronne=col('#d9cfba'),marche=col('#c4bcaa'),AS=.55;
 CA.poser(0,()=>{
  for(const[ax,az,bx,bz]of CA.MURS){const l=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/l,tz=(bz-az)/l,nx=-tz,nz=tx,E=.36,n=Math.ceil(l/2);
   /* hauteurs de part et d'autre du mur, à la distance s de son début */
   const H=s=>{const t=clamp(s,.06,l-.06),x=ax+tx*t,z=az+tz*t,a=CA.alt(x+nx*.42,z+nz*.42),b=CA.alt(x-nx*.42,z-nz*.42),hi=Math.max(a,b),lo=Math.min(a,b);
    return{hi,lo,haut:hi+clamp((hi-lo-.12)*3,0,1),x:ax+tx*s,z:az+tz*s,s};};
   for(let i=0;i<n;i++){const p=H(l*i/n),q=H(l*(i+1)/n),m=H(l*(i+.5)/n);if(Math.max(p.hi-p.lo,q.hi-q.lo,m.hi-m.lo)<.15)continue;
    const P=(o,y,k)=>[o.x+nx*E*k,y,o.z+nz*E*k],face=(a,b,k,y0a,y0b,y1a,y1b,c,e)=>quad([P(a,y0a,k*e),P(b,y0b,k*e),P(b,y1b,k*e),P(a,y1a,k*e)],[nx*k,0,nz*k],c,LY.plain,[[a.s/3,y0a/3],[b.s/3,y0b/3],[b.s/3,y1b/3],[a.s/3,y1a/3]]);
    /* appareil en pierres : un fond de mortier, puis des assises horizontales de blocs aux teintes variées */
    for(const k of[1,-1]){const[a,b]=k>0?[p,q]:[q,p];
     face(a,b,k,a.lo-.7,b.lo-.7,a.haut-.14,b.haut-.14,mortier,1);
     face(a,b,k,a.haut-.14,b.haut-.14,a.haut+.02,b.haut+.02,couronne,1.18);
     const y0=Math.min(a.lo,b.lo)-.1,y1=Math.max(a.haut,b.haut)-.14,mi=t=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,s:a.s+(b.s-a.s)*t,lo:a.lo+(b.lo-a.lo)*t,haut:a.haut+(b.haut-a.haut)*t});
     for(let r=Math.floor(y0/AS);r*AS<y1;r++){const d=(Math.abs(r*7+i*3)%5+2)/10,coupes=[0,d,d+.45,1];
      for(let c=0;c<3;c++){const u=mi(coupes[c]),v=mi(Math.min(1,coupes[c+1])-.012),cl=o=>[clamp(r*AS+.025,o.lo-.7,o.haut-.14),clamp((r+1)*AS,o.lo-.7,o.haut-.14)],[ua,ub]=cl(u),[va,vb]=cl(v);
       if(ub-ua<.04&&vb-va<.04)continue;face(u,v,k,ua,va,ub,vb,moellon[Math.abs(r*11+i*5+c*3+(k>0?0:2))%moellon.length],1.05);}}}
    quad([P(p,p.haut+.02,1.18),P(q,q.haut+.02,1.18),P(q,q.haut+.02,-1.18),P(p,p.haut+.02,-1.18)],[0,1,0],couronne,LY.plain);
    for(const[o,k,on]of[[p,-1,i===0],[q,1,i===n-1]])if(on){const a=P(o,0,k),b=P(o,0,-k);quad([[a[0],o.lo-.7,a[2]],[b[0],o.lo-.7,b[2]],[b[0],o.haut,b[2]],[a[0],o.haut,a[2]]],[tx*k,0,tz*k],moellon[i%5],LY.plain);}
    const lo=Math.min(p.lo,q.lo,m.lo),cime=Math.max(p.haut,q.haut,m.haut),c=[P(p,0,1),P(q,0,1),P(q,0,-1),P(p,0,-1)];
    addPoly([c.flatMap(v=>[v[0],v[2]])],cime-lo,'rempart').sol=lo;}}
  /* le grand escalier qui monte de la place du Château */
  for(const a of CA.ACCES){if(!a.marches)continue;const[b0,b1]=a.b,[h0,h1]=a.h,x0=(b0[0]+b1[0])/2,z0=(b0[1]+b1[1])/2,dx=(h0[0]+h1[0])/2-x0,dz=(h0[1]+h1[1])/2-z0,L=Math.hypot(dx,dz),w=Math.hypot(b1[0]-b0[0],b1[1]-b0[1]),n=Math.ceil(L/.38),ang=Math.atan2(dx,dz);
   for(let i=0;i<n;i++){const t=(i+.5)/n,x=x0+dx*t,z=z0+dz*t,y=CA.alt(x,z);obox(x,z,ang,w,L/n+.03,y-.9,y+.01,marche,LY.plain);}}
 });
 if(M.chapelle){const[x,z]=M.chapelle;
  /* clocher : la tour Yolande et sa flèche */
  const bx=x-13,bz=z+3;sur(CA.alt(bx,bz),()=>{obox(bx,bz,.35,6,6,-4,30,claire,LY.stone);for(const k of[0,1,2,3]){const a=.35+k*1.5708;obox(bx+Math.sin(a)*3.05,bz+Math.cos(a)*3.05,a,1.5,.25,24,28.5,col('#262a33'));}
  obox(bx,bz,.35,6.6,6.6,30,30.8,pierre);cyl(bx,bz,30.8,44,3.7,0,4,ardoise,LY.tiles);addPoly(rectPoly(bx,bz,.35,6,6),30,'monument').sol=CA.fixe;});
  /* grandes verrières de l'abside */
  for(let k=-2;k<=2;k++){const a=1.75+k*.34,r=11.5;if(!G.world.boxes.some(b=>b.p&&G.world.dedans(b,x+Math.sin(a)*r,z+Math.cos(a)*r)))continue;}}

 /* ---------- cathédrale : clocher carré, pignon à rose ---------- */
 if(M.cathedrale){const[x,z]=M.cathedrale;
  /* le pignon se dresse sur la façade ouest de l'emprise */
  let b=null;for(const q of G.world.boxes)if(q.p&&q.y0===undefined&&G.world.dedans(q,x,z))b=q;
  if(b)sur(b.sol,()=>{const r=b.p[0];let best=null,bx0=1e9;for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,l=Math.hypot(r[j]-r[i],r[j+1]-r[i+1]),mx=(r[i]+r[j])/2;if(l>12&&mx<bx0){bx0=mx;best=[r[j],r[j+1],r[i],r[i+1],l];}}
   if(best){const[ax,az,cx,cz,l]=best,nx=-(cz-az)/l,nz=(cx-ax)/l,mx=(ax+cx)/2,mz=(az+cz)/2,a=Math.atan2(nx,nz),h=b.h,o=.25,
     P=(u,y,e)=>[ax+(cx-ax)*u+nx*(e||o),y,az+(cz-az)*u+nz*(e||o)];
    quad([P(0,h),P(1,h),P(.5,h+9),P(.5,h+9)],[nx,0,nz],claire,LY.stone,[[0,0],[l/3,0],[l/6,3],[l/6,3]]);
    const rose=(r0,cl,e)=>{for(let i=0;i<16;i++){const t=i/16*6.2832,v=(i+1)/16*6.2832,q=tt=>[mx+Math.cos(a)*Math.cos(tt)*r0+nx*e,h-3.4+Math.sin(tt)*r0,mz-Math.sin(a)*Math.cos(tt)*r0+nz*e];quad([[mx+nx*e,h-3.4,mz+nz*e],q(t),q(v),[mx+nx*e,h-3.4,mz+nz*e]],[nx,0,nz],cl);}};
    rose(2.6,pierre,.3);rose(2.1,col('#33486e'),.36);rose(.6,or,.42);
    obox(mx+nx*.3,mz+nz*.3,a,3.6,.5,0,6,col('#3a2a20'));obox(mx+nx*.5,mz+nz*.5,a,5,.5,6,6.6,claire);for(const u of[-2.4,2.4])obox(mx+Math.cos(a)*u+nx*.45,mz-Math.sin(a)*u+nz*.45,a,.8,.7,0,6,claire,LY.stone);
    for(const u of[0,1]){const q=P(u,0,.3);addBox(q[0]-.7,q[2]-.7,q[0]+.7,q[2]+.7,h).sol=b.sol;obox(q[0],q[2],a,1.4,1.4,0,h+1.5,claire,LY.stone);cyl(q[0],q[2],h+1.5,h+5,.8,0,4,ardoise);}}});
  sur(b?b.sol:CA.alt(x,z),()=>{obox(x+15,z-9,0,5.5,5.5,b?b.h-1:20,32,pierre,LY.stone);cyl(x+15,z-9,32,40,3.8,0,4,ardoise,LY.tiles);});}

 /* ---------- halles : toit de verre à deux pans et lanterneau ---------- */
 if(M.halles){const[x,z]=M.halles;const h_=G.world.boxes.find(q=>q.p&&q.y0===undefined&&G.world.dedans(q,x,z));sur(h_&&h_.sol!==undefined?h_.sol:CA.alt(x,z),()=>{obox(x,z,.55,9,20,9,11.2,col('#b9d0d6'),LY.glass);obox(x,z,.55,10,21,11.2,11.6,col('#3f5a52'));sign(x-18,6.2,z+10,Math.atan2(-18,10),9,'LES HALLES','#e8e0d0');});}

 /* ---------- théâtre : colonnes et fronton côté boulevard ---------- */
 const fronton=(centre,larg,haut,texte)=>{let b=null;for(const q of G.world.boxes)if(q.p&&q.y0===undefined&&G.world.dedans(q,centre[0],centre[1]))b=q;if(!b)return;
  const r=b.p[0];let best=null,bs=-1e9;for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,l=Math.hypot(r[j]-r[i],r[j+1]-r[i+1]);if(l<7)continue;const nx=(r[j+1]-r[i+1])/l,nz=-(r[j]-r[i])/l,mx=(r[i]+r[j])/2,mz=(r[i+1]+r[j+1])/2,s=G.carte.sol(mx+nx*5,mz+nz*5),score=(s===2||s===3||s===4?100:0)+l;if(score>bs){bs=score;best=[mx,mz,nx,nz,Math.min(l,larg)];}}
  if(!best)return;sur(b.sol,()=>{const[mx,mz,nx,nz,l]=best,a=Math.atan2(nx,nz),tx=Math.cos(a),tz=-Math.sin(a),n=Math.max(4,Math.round(l/3.4));
  for(let k=0;k<=n;k++){const u=-l/2+l*k/n,px=mx+tx*u+nx*1.1,pz=mz+tz*u+nz*1.1;cyl(px,pz,CA.alt(px,pz)-b.sol-.3,haut,.36,.3,8,claire,LY.stone);addBox(px-.35,pz-.35,px+.35,pz+.35,haut,'pilier').sol=b.sol;}
  obox(mx+nx*.7,mz+nz*.7,a,l+1,1.6,haut,haut+.8,claire,LY.stone);
  const P=(u,y)=>[mx+tx*u+nx*1.5,y,mz+tz*u+nz*1.5];quad([P(-l/2-.5,haut+.8),P(l/2+.5,haut+.8),P(0,haut+3.6),P(0,haut+3.6)],[nx,0,nz],claire,LY.stone);
  if(texte)sign(mx+nx*1.62,haut+1.6,mz+nz*1.62,a,Math.min(l*.6,7),texte,'#e8d8a8');});};
 if(M.theatre)fronton(M.theatre,18,7.5,'THÉÂTRE');

 /* ---------- gare : horloge et grand auvent ---------- */
 if(M.gare){fronton(M.gare,22,5.2,'GARE DE CHAMBÉRY');}

 /* ---------- carré Curial : portail sur la cour ---------- */
 if(M.curial){const[x,z]=M.curial;sign(x,7,z,0,7,'CARRÉ CURIAL','#ffd166');}

 /* ---------- place Saint-Léger : terrasses et fontaine basse ---------- */
 {const[x0,z0]=M.saintleger;const R=K.rng(511),P=G.carte.sol;let n=0;
  for(let k=0;k<400&&n<14;k++){const x=x0+(R()-.5)*60,z=z0+(R()-.5)*60;if(P(x,z)!==4||P(x+2,z)!==4||P(x-2,z)!==4||P(x,z+2)!==4||P(x,z-2)!==4)continue;const q={x,z};if(G.world.collide(q,2,0))continue;n++;sur(CA.alt(x,z),()=>{
   const c=col(['#a8403a','#2f5d8a','#2f7a55','#b9842f'][n%4]);cyl(x,z,0,2.3,.05,.05,5,col('#d9d9d9'));cyl(x,z,2.2,2.75,1.5,0,8,c);cyl(x,z,.68,.74,.55,.55,8,claire);cyl(x,z,0,.7,.06,.06,5,ardoise);
   for(const s of[-1,1]){obox(x+s*.95,z,0,.45,.45,.42,.48,col('#8a5a34'));obox(x+s*1.17,z,0,.06,.45,.48,.95,col('#8a5a34'));}addBox(x-.6,z-.6,x+.6,z+.6,.74,'table');});}}

 /* ---------- parc du Verney : kiosque ---------- */
 {const q=G.carte.proche(M.verney[0],M.verney[1],e=>e.c===7),x=(q?q.x:M.verney[0])+6,z=q?q.z:M.verney[1];
  if(!G.world.boxes.some(b=>b.p&&G.world.dedans(b,x,z,3)))sur(CA.alt(x,z),()=>{cyl(x,z,-1,.5,3.4,3.4,8,pierre,LY.stone);for(let k=0;k<8;k++){const a=k*.7854;cyl(x+Math.cos(a)*3,z-Math.sin(a)*3,.5,3.6,.08,.08,5,col('#2f4f46'));}cyl(x,z,3.6,5.2,3.9,0,8,col('#2f6b55'));addBox(x-2.4,z-2.4,x+2.4,z+2.4,.5,'kiosque');});}
}
return{build};
})();
