/* Les lieux reconnaissables de Chambéry, ajoutés par-dessus les emprises de la carte. */
'use strict';
G.monuments=(()=>{
function build(K,O){const CA=G.carte,sur=(y,f)=>CA.poser(y,f),{obox,cyl,quad,rectPoly}=O,{col,addPoly,addBox,sign,LY}=K,M=G.carte.C.monu;
 const pierre=col('#cfc4ab'),claire=col('#e4dccb'),ardoise=col('#454b57'),bronze=col('#4f5f55'),gris=col('#8f9299'),eau=col('#3f8fb0'),or=col('#c9a227');

 /* ---------- la fontaine des Éléphants ---------- */
 {const[x,z]=M.elephants;sur(CA.alt(x,z),()=>{
  cyl(x,z,-1.5,.1,8.4,8.4,16,pierre,LY.stone);cyl(x,z,0,.75,8.4,8.4,16,pierre,LY.stone);cyl(x,z,.75,.8,7.6,7.6,16,eau);
  cyl(x,z,.8,2,3.4,3.1,8,claire,LY.stone);cyl(x,z,2,4.6,2.3,2.2,8,claire,LY.stone);cyl(x,z,4.6,5.1,2.8,2.8,8,pierre);
  /* quatre éléphants, l'avant du corps sortant du socle, la trompe vers le bassin */
  for(let k=0;k<4;k++){const a=k*Math.PI/2,s=Math.sin(a),c=Math.cos(a),p=(u,v)=>[x+c*u+s*v,z-s*u+c*v],bloc=(u,v,w,d,y0,y1,cl)=>{const q=p(u,v);obox(q[0],q[1],a,w,d,y0,y1,cl||gris);};
   bloc(0,3.1,2.1,1.9,2.3,3.9);bloc(0,4.45,1.5,1.2,3,4.5);for(const e of[-1,1]){bloc(e*1.05,4.2,.75,.22,2.9,4.4);bloc(e*.62,3.7,.55,.62,.8,2.4);bloc(e*.48,5.2,.14,.7,2.85,3,claire);}
   bloc(0,5.15,.62,.5,2.6,3.5);bloc(0,5.45,.45,.45,1.9,2.8);bloc(0,5.75,.34,.4,1.45,2.05);bloc(0,6.05,.28,.45,1.3,1.6);
   const j=p(0,6.6);cyl(j[0],j[1],.8,1.35,.1,.04,5,col('#bfe4f2'));
   const t=p(0,2.5);obox(t[0],t[1],a,2.6,.5,3.9,4.3,or);}
  cyl(x,z,5.1,6.2,1.7,1.4,8,pierre,LY.stone);cyl(x,z,6.2,14.6,.95,.78,12,claire,LY.stone);cyl(x,z,14.6,15.3,1.45,1.45,8,pierre);
  /* la statue au sommet de la colonne */
  cyl(x,z,15.3,17.3,.55,.3,8,bronze);cyl(x,z,17.3,17.95,.3,.24,8,bronze);obox(x+.45,z,0,.6,.16,16.5,16.72,bronze);
  addPoly([[...Array(16)].flatMap((_,i)=>{const a=i/16*6.2832;return[x+Math.cos(a)*8.5,z+Math.sin(a)*8.5];})],.8,'fontaine').sol=CA.alt(x,z);addBox(x-2.4,z-2.4,x+2.4,z+2.4,16,'monument').sol=CA.alt(x,z);});}

 /* ---------- château des ducs de Savoie : tours rondes à poivrière, donjon, Sainte-Chapelle ---------- */
 const tour=(x,z,r,h)=>sur(CA.alt(x,z),()=>{cyl(x,z,-4,h,r*1.06,r,12,col('#bfb298'),LY.stone);cyl(x,z,h-.5,h,r*1.18,r*1.18,12,claire);cyl(x,z,h,h+r*1.9,r*1.22,0,12,ardoise,LY.tiles);
  for(let y=4;y<h-2;y+=4.5)for(let k=0;k<4;k++){const a=k*1.5708+.6;obox(x+Math.sin(a)*r*1.0,z+Math.cos(a)*r*1.0,a,.55,.2,y,y+1.3,col('#262a33'));}
  addPoly([[...Array(12)].flatMap((_,i)=>{const a=i/12*6.2832;return[x+Math.cos(a)*r*1.06,z+Math.sin(a)*r*1.06];})],h,'monument').sol=CA.fixe;});
 tour(603,951,5.2,26);tour(636,1028,4.2,19);tour(618,1032,4.2,19);tour(556,1016,4.6,21);tour(662,1072,4.4,22);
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
