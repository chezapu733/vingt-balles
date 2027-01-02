/* Chambéry en volumes : sols, bâtiments, berges, mobilier, montagnes.
   La géométrie vient de carte.js ; l'habillage d'un pan de mur passe par une seule fonction,
   G.ville.facade(K, pan), pour qu'un kit de façades puisse la remplacer.
   K = la boîte à outils de world.js (maillages par tuile de 200 m, collisions, mobilier). */
'use strict';
G.ville=(()=>{
const T=THREE,CA=G.carte,SOL=CA.SOL,SIZE=CA.SIZE;
let K,mont=null,montMat=null;const bleu=new THREE.Color(.24,.42,.72);
const hasard=(x,z)=>{const v=Math.sin(x*12.9898+z*78.233)*43758.5453;return v-Math.floor(v);};

/* ---------- outils ---------- */
const ville=(x,z)=>K.cityOf(K.chunk(x,z),'city');
/* pan vertical ou horizontal dans le maillage ville (4 points dans le sens direct vu de face) */
/* fin=true : petits détails, masqués au loin */
let fin=false;
const detail=f=>{fin=true;f();fin=false;};
function quad(P,n,color,layer,uv,seed){(fin?K.cityOf(K.chunk(P[0][0],P[0][2]),'det'):ville(P[0][0],P[0][2])).face(P[0],P[1],P[2],P[3],n,color,uv||[[0,0],[1,0],[1,1],[0,1]],layer||0,seed||0,0);}
/* boîte tournée : centre (x,z), cap ang (avant = sin, cos), largeur w en travers, profondeur d dans l'axe */
function obox(x,z,ang,w,d,y0,y1,color,layer){const s=Math.sin(ang),c=Math.cos(ang),P=(u,v)=>[x+c*u+s*v,z-s*u+c*v],
  k=[P(-w/2,d/2),P(w/2,d/2),P(w/2,-d/2),P(-w/2,-d/2)],N=[[s,c],[c,-s],[-s,-c],[-c,s]];
 for(let i=0;i<4;i++){const a=k[i],b=k[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]);quad([[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]],[N[i][0],0,N[i][1]],color,layer,[[0,0],[l/3,0],[l/3,(y1-y0)/3],[0,(y1-y0)/3]]);}
 quad(k.map(p=>[p[0],y1,p[1]]),[0,1,0],color,layer);}
const rectPoly=(x,z,ang,w,d)=>{const s=Math.sin(ang),c=Math.cos(ang),r=[];for(const[u,v]of[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]])r.push(x+c*u+s*v,z-s*u+c*v);return[r];};
/* cylindre ou cône (fontaine, tours) */
function cyl(x,z,y0,y1,r0,r1,n,color,layer){for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,am=(a+b)/2,ax=Math.cos(a),az=-Math.sin(a),bx=Math.cos(b),bz=-Math.sin(b),l=r0*6.2832/n;
  quad([[x+ax*r0,y0,z+az*r0],[x+bx*r0,y0,z+bz*r0],[x+bx*r1,y1,z+bz*r1],[x+ax*r1,y1,z+az*r1]],[Math.cos(am),(r0-r1)/(y1-y0||1),-Math.sin(am)],color,layer,[[i*l/3,0],[(i+1)*l/3,0],[(i+1)*l/3,(y1-y0)/3],[i*l/3,(y1-y0)/3]]);}
 if(r1>.05)for(let i=0;i<n;i+=1){const a=i/n*6.2832,b=(i+1)/n*6.2832;quad([[x,y1,z],[x+Math.cos(a)*r1,y1,z-Math.sin(a)*r1],[x+Math.cos(b)*r1,y1,z-Math.sin(b)*r1],[x,y1,z]],[0,1,0],color,layer);}}
/* triangulation d'un polygone à trous ; rappelle f(a,b,c) avec des triangles tournés vers le haut */
function triangles(anneaux,f){const v=anneaux.map(r=>{const o=[];for(let i=0;i<r.length;i+=2)o.push(new T.Vector2(r[i],r[i+1]));return o;}),tous=v.flat();
 for(const t of T.ShapeUtils.triangulateShape(v[0],v.slice(1))){const a=tous[t[0]],b=tous[t[1]],c=tous[t[2]];if((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)<0)f(a,b,c);else f(a,c,b);}}
function plafond(anneaux,y,color,layer,bas){triangles(anneaux,(a,b,c)=>{const P=p=>[p.x,y,p.y],q=bas?[P(a),P(c),P(b)]:[P(a),P(b),P(c)];
  quad([q[0],q[1],q[2],q[0]],[0,bas?-1:1,0],color,layer,[[q[0][0]/4,q[0][2]/4],[q[1][0]/4,q[1][2]/4],[q[2][0]/4,q[2][2]/4],[q[0][0]/4,q[0][2]/4]]);});}
/* chaque côté d'un contour : f(ax,az,bx,bz,nx,nz,l), la normale sortante à droite de a->b vu dans le plan x,z */
function cotes(anneaux,f){for(const r of anneaux)for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,px=r[i],pz=r[i+1],qx=r[j],qz=r[j+1],l=Math.hypot(qx-px,qz-pz);if(l>.15)f(qx,qz,px,pz,(qz-pz)/l,-(qx-px)/l,l);}}

/* ---------- sols ---------- */
const TEINTE={[SOL.cour]:['#cfc8ba',5,.03],[SOL.route]:['#e4e4e8',0,.02],[SOL.trottoir]:['#dcd9d3',1,.09],[SOL.pieton]:['#f3dfc2',1,.06],[SOL.sentier]:['#f0dcb4',5,.055],[SOL.herbe]:['#dfeac6',2,.05],[SOL.rail]:['#8a7c6e',5,.035]};
function gnd(x,z){K.B(x,z,'ground');return K.chunk(x,z).b.gnd;}
/* sommet de sol : y au-dessus du terrain */
function gs(b,x,y,z,n,color,surf){b.p.push(x,y+CA.alt(x,z),z);if(n[1]>.9)n=CA.normale(x,z);b.n.push(n[0],n[1],n[2]);b.c.push(color.r,color.g,color.b);b.u.push(0,0);b.s.push(surf);}
/* une facette horizontale est découpée comme le terrain ; un muret vertical, en tronçons de 3 m le long de son premier côté */
function gface(b,P,n,color,surf){if(n[1]>.9){for(const[i,j,k]of[[0,1,2],[0,2,3]])CA.decouper([P[i][0],P[i][2]],[P[j][0],P[j][2]],[P[k][0],P[k][2]],(A,B,C)=>{for(const q of[A,B,C])gs(b,q[0],P[0][1],q[1],n,color,surf);});return;}
 const m=Math.max(1,Math.ceil(Math.hypot(P[1][0]-P[0][0],P[1][2]-P[0][2])/3)),L=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t];
 for(let s=0;s<m;s++){const Q=[L(P[0],P[1],s/m),L(P[0],P[1],(s+1)/m),L(P[3],P[2],(s+1)/m),L(P[3],P[2],s/m)];for(const i of[0,1,2,0,2,3])gs(b,Q[i][0],Q[i][1],Q[i][2],n,color,surf);}}
function gtri(b,pts,y,color,surf){CA.decouper([pts[0].x,pts[0].y],[pts[1].x,pts[1].y],[pts[2].x,pts[2].y],(A,B,C)=>{for(const q of[A,B,C])gs(b,q[0],y,q[1],[0,1,0],color,surf);});}
const bordDeTuile=(ax,az,bx,bz)=>(Math.abs(ax-bx)<.05&&Math.abs(ax/200-Math.round(ax/200))<.001)||(Math.abs(az-bz)<.05&&Math.abs(az/200-Math.round(az/200))<.001);
function sols(){const col=K.col,pierre=col('#c9c5bd'),mur=col('#b7ad9a'),fer=col('#3a3f48');
 CA.tuiles.forEach((lot,k)=>{const n=SIZE/200,cx=(k%n)*200+100,cz=Math.floor(k/n)*200+100,b=gnd(cx,cz);
  for(const q of lot){if(q.code===SOL.eau)continue;const[c,surf,y]=TEINTE[q.code],cc=col(c);triangles(q.anneaux,(p,r,s)=>gtri(b,[p,r,s],y,cc,surf));}
  /* bordures de trottoir */
  for(const q of lot){if(q.code===SOL.route)cotes(q.anneaux,(ax,az,bx,bz,nx,nz,l)=>{if(bordDeTuile(ax,az,bx,bz))return;const mx=(ax+bx)/2,mz=(az+bz)/2,dehors=CA.sol(mx+nx*.8,mz+nz*.8);if(G.rue.dans(mx,mz))return;if(dehors!==SOL.trottoir&&dehors!==SOL.pieton)return;
     gface(b,[[bx,.02,bz],[ax,.02,az],[ax,.1,az],[bx,.1,bz]],[-nx,0,-nz],pierre,6);gface(b,[[bx,.1,bz],[ax,.1,az],[ax+nx*.05,.14,az+nz*.05],[bx+nx*.05,.14,bz+nz*.05]],[-nx*.7,.7,-nz*.7],pierre,6);gface(b,[[ax+nx*.05,.14,az+nz*.05],[ax+nx*.22,.14,az+nz*.22],[bx+nx*.22,.14,bz+nz*.22],[bx+nx*.05,.14,bz+nz*.05]],[0,1,0],pierre,6);});
   /* berges et ponts : mur de quai, garde-corps */
   if(q.code===SOL.eau)cotes(q.anneaux,(ax,az,bx,bz,nx,nz,l)=>{if(bordDeTuile(ax,az,bx,bz))return;const mx=(ax+bx)/2,mz=(az+bz)/2,pont=G.world.eauBateau(mx+nx*.9,mz+nz*.9),bas=pont?-.5:-2.4;
     gface(b,[[bx,bas,bz],[ax,bas,az],[ax,.1,az],[bx,.1,bz]],[-nx,0,-nz],mur,5);
     const ang=Math.atan2(bx-ax,bz-az),ox=nx*.2,oz=nz*.2;obox(mx+ox,mz+oz,ang,.07,l,.98,1.06,fer);
     detail(()=>{for(let u=0;u<l;u+=2.4){const t=u/l;obox(ax+(bx-ax)*t+ox,az+(bz-az)*t+oz,ang,.07,.07,.05,1,fer);}});
     if(pont)K.addPoly(rectPoly(mx+ox,mz+oz,ang,.3,l+.1),1.1,'gardecorps');});}});
 /* au-delà de la carte : la campagne, jusqu'au pied des montagnes */
 /* (hors carte l'altitude est celle du bord : des bandes de 10 m perpendiculaires au bord suffisent) */
 const champ=col('#9fae86'),bande=(x0,z0,x1,z1)=>{const b=gnd(clamp((x0+x1)/2,1,SIZE-1),clamp((z0+z1)/2,1,SIZE-1));for(const q of[[x0,z1],[x1,z1],[x1,z0],[x0,z1],[x1,z0],[x0,z0]])gs(b,q[0],-.02,q[1],[0,1,0],champ,2);};
 for(let u=0;u<SIZE;u+=10){bande(u,-700,u+10,0);bande(u,SIZE,u+10,SIZE+700);bande(-700,u,0,u+10);bande(SIZE,u,SIZE+700,u+10);}
 for(const x of[-700,SIZE])for(const z of[-700,SIZE])bande(x,z,x+700,z+700);
 for(const[x0,z0,x1,z1]of[[-30,-30,1,SIZE+30],[SIZE-1,-30,SIZE+30,SIZE+30],[-30,-30,SIZE+30,1],[-30,SIZE-1,SIZE+30,SIZE+30]])K.addBox(x0,z0,x1,z1,60,'bord');}
function marquages(){const col=K.col,blanc=col('#eef1f7'),C=CA.C;
 const trait=(x,z,ang,w,d,y)=>{const s=Math.sin(ang),c=Math.cos(ang),P=(u,v)=>[x+c*u+s*v,y,z-s*u+c*v];gface(gnd(x,z),[P(-w/2,d/2),P(w/2,d/2),P(w/2,-d/2),P(-w/2,-d/2)],[0,1,0],blanc,4);};
 for(const[px,pz,a,pw]of C.passages){const x=px/10,z=pz/10,w=pw/10;for(let u=-w/2+.6;u<w/2-.3;u+=1){const qx=x+Math.cos(a)*u,qz=z-Math.sin(a)*u;if(CA.sol(qx,qz)===SOL.route)trait(qx,qz,a,.5,2.6,.045);}}
 for(const e of CA.aretes){if(e.c>3||e.w<5.5||e.sens)continue;const A=CA.nodes[e.a],B=CA.nodes[e.b],ang=Math.atan2(B.x-A.x,B.z-A.z),d0=CA.adj[e.a].length>2?7:1,d1=CA.adj[e.b].length>2?7:1;
  for(let u=d0;u+2.5<e.l-d1;u+=7){const t=(u+1.25)/e.l;trait(A.x+(B.x-A.x)*t,A.z+(B.z-A.z)*t,ang,.14,2.5,.04);}}
 /* voies ferrées : traverses et rails */
 const acier=col('#9aa0a8'),bois=col('#5a4636');
 for(const r of C.rails){const p=CA.metres(r);for(let i=0;i+3<p.length;i+=2){const ax=p[i],az=p[i+1],bx=p[i+2],bz=p[i+3],l=Math.hypot(bx-ax,bz-az);if(l<.5)continue;const ang=Math.atan2(bx-ax,bz-az),nx=Math.cos(ang),nz=-Math.sin(ang);
   for(let u=.4;u<l;u+=1.3){const x=ax+(bx-ax)*u/l,z=az+(bz-az)*u/l,b=gnd(x,z),s=Math.sin(ang),c=Math.cos(ang),P=(a,v)=>[x+c*a+s*v,.06,z-s*a+c*v];gface(b,[P(-1.25,.13),P(1.25,.13),P(1.25,-.13),P(-1.25,-.13)],[0,1,0],bois,5);}
   for(const e of[-.72,.72])gface(gnd((ax+bx)/2,(az+bz)/2),[[ax+nx*(e-.05),.11,az+nz*(e-.05)],[ax+nx*(e+.05),.11,az+nz*(e+.05)],[bx+nx*(e+.05),.11,bz+nz*(e+.05)],[bx+nx*(e-.05),.11,bz+nz*(e-.05)]].reverse(),[0,1,0],acier,5);}}}

/* ---------- habillage d'un pan de façade ---------- */
/* teintes des centres savoyards : ocres, crèmes, roses passés, gris pierre */
const ENDUITS=['#e3a83e','#b85a3e','#d98274','#e9b6a0','#ecd07a','#ecdfbf','#dc8a45','#c9c2b2','#b3bd94','#c47642','#aebcc2','#d9a066','#a94f45','#f0c25e'];
/* volets peints et socles de pierre ou d'enduit */
const VOLETS=['#5c7a68','#2f6446','#7895a6','#8c2f27','#9a6636','#e4ddca','#42587c','#a3ab94','#6b4434'],SOCLES=['#c3bcae','#a7a298','#dcd2ba','#b59a7c','#8f8c86'];
/* rue de Boigne : façades unifiées, roses et ocres passés, volets brun rouge (relevés sur les photos de la ville) */
const BOIGNE=['#d9a08c','#dfae8e','#d59a88','#e3bd8c'],VOLETS_BOIGNE='#7b4b3b';
const MODERNES=['#e6e1d6','#d8d2c4','#cbbfae','#e0d2bc','#c2c6c8','#d9c2a6','#b8ada0'];
/* relief des murs texturés du centre ancien (ni photo, ni habillage, ni modules) : encadrements, appuis, volets et
   bandeaux posés exactement sur ce que peint la texture (cotes de tools/facades.py), avec la même texture.
   [x0, z0, x1, z1, saillie] en mètres dans la case ; rangé par carrés de 40 m, affiché seulement de près (world.js) */
const volets=(a,b,z0,z1)=>[[a,z0,b,z1,.055]];
const CREUX={home:[3,2.8,[[.86,.72,.95,2.22,.08],[2.05,.72,2.14,2.22,.08],[.86,2.22,2.14,2.355,.11],[.83,.62,2.17,.72,.15],...volets(.36,.9,.72,2.22),...volets(2.1,2.64,.72,2.22),[0,0,3,.12,.05]]],
 home2:[3,2.8,[[.73,.7,.8,2.25,.07],[2.2,.7,2.27,2.25,.07],[.73,2.25,2.27,2.355,.1],[.68,.6,2.32,.7,.14],[2.42,.75,2.9,1.13,.2]]],
 stone:[3.1,3.1,[[.81,.2,.95,2.5,.09],[2.15,.2,2.29,2.5,.09],[.81,2.5,2.29,2.71,.1],[.73,2.71,2.37,2.8,.15],[0,0,3.1,.11,.09]]],
 brick:[3.1,3.1,[[.78,.75,.85,2.35,.06],[2.25,.75,2.32,2.35,.06],[.73,.66,2.37,.75,.12],[.75,2.35,2.35,2.59,.07]]]};
function creux(s,y0,y1,couleur,layer,bay,etage,ao){const M=CREUX[G.tex.LAYERS[layer]];if(!M||y1-y0<2)return;
 const[W,H,E]=M,nf=Math.max(1,Math.round((y1-y0)/etage)),fh=(y1-y0)/nf,len=Math.hypot(s.bx-s.ax,s.bz-s.az),nb=Math.max(1,Math.round(len/bay)),bw=len/nb,tx=(s.bx-s.ax)/len,tz=(s.bz-s.az)/len,nx=-tz,nz=tx,sd=s.seed+nx*.31+nz*.17;
 if(fh<2||bw<1.5)return;
 for(let k=0;k<nb;k++){const mx=s.ax+tx*(k+.5)*bw,mz=s.az+tz*(k+.5)*bw,b=K.cityOf(K.chunk(mx,mz),'~'+Math.floor(mx/40)+','+Math.floor(mz/40));
  for(let f=0;f<nf;f++){const A=lerp(ao,1,(f+.5)/nf);for(const[x0,z0,x1,z1,d]of E){
    const P=(x,z,e)=>{const u=(k+x/W)*bw;return[s.ax+tx*u+nx*(e+.004),y0+(f+z/H)*fh,s.az+tz*u+nz*(e+.004)];},U=(x,z)=>[k+x/W,f+z/H];
    const face=(q,n,o)=>b.face(P(...q[0]),P(...q[1]),P(...q[2]),P(...q[3]),n,couleur,q.map(v=>U(v[0],v[1])),layer,sd,0,[A*o,A*o,A*o,A*o]);
    face([[x0,z0,d],[x1,z0,d],[x1,z1,d],[x0,z1,d]],[nx,0,nz],1.06);
    if(x1-x0<z1-z0){ /* montant ou volet : les deux chants */
     face([[x0,z0,0],[x0,z0,d],[x0,z1,d],[x0,z1,0]],[-tx,0,-tz],.6);face([[x1,z0,d],[x1,z0,0],[x1,z1,0],[x1,z1,d]],[tx,0,tz],.75);}
    else{ /* linteau, appui, bandeau : dessous et dessus */
     face([[x0,z0,0],[x1,z0,0],[x1,z0,d],[x0,z0,d]],[0,-1,0],.45);face([[x0,z1,d],[x1,z1,d],[x1,z1,0],[x0,z1,0]],[0,1,0],1.15);}}}}}
/* bandeau saillant le long d'un pan (corniche, appui d'étage) */
function bandeau(s,y0,y1,ep,color){fin=true;const ax=s.ax+s.nx*ep,az=s.az+s.nz*ep,bx=s.bx+s.nx*ep,bz=s.bz+s.nz*ep;
 quad([[ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y1,az]],[s.nx,0,s.nz],color);
 quad([[s.ax,y0,s.az],[s.bx,y0,s.bz],[bx,y0,bz],[ax,y0,az]],[0,-1,0],color);quad([[ax,y1,az],[bx,y1,bz],[s.bx,y1,s.bz],[s.ax,y1,s.az]],[0,1,0],color);fin=false;}
/* pan : {ax,az,bx,bz (dehors = à gauche de a->b),nx,nz,l,y0,h,style,seed,color,rue}
   styles : 0 centre ancien, 1 immeuble, 2 maison, 3 hangar, 4 église, 5 château, 6 halles, 7 théâtre,
   8 gare, 9 caserne à arcades, 10 remise, 11 tour ancienne, 12 bâtiment public, 13 tour de verre */
function facade(K,s){const{LY,walls,soft,col}=K,b=ville(s.ax,s.az),pts=[[s.ax,s.az],[s.bx,s.bz]],st=s.style,h=s.h,c=s.color,sd=s.seed;
 const mur=(y0,y1,couleur,layer,bay,etage,ao)=>{if(y1-y0>.3)walls(b,0,0,0,0,y0,y1,couleur,layer,bay,etage,sd,ao,pts);};
 if(s.l<1.1||st===10){mur(s.y0,h,c,LY.plain,3,3,.8);return;}
 if(st===3){mur(s.y0,h,c,LY.indus,6,h,.75);return;}
 if(st===6){mur(s.y0,Math.min(4,h),col('#e8e0d0'),s.rue?K.devanture:LY.lobby,4,4,.8);mur(Math.max(4,s.y0),h,col('#c8d4d8'),LY.glass,2.4,2.6,.9);if(s.rue)bandeau(s,3.8,4.15,.6,col('#3f5a52'));bandeau(s,h-.35,h+.1,.4,col('#3f5a52'));return;}
 if(st===13){mur(s.y0,h,col('#8fb4d8'),LY.tverre,3.1,3.4,.9);for(let y=3.6;y<h;y+=10.2)bandeau(s,y,y+.3,.15,col('#d8dde4'));bandeau(s,h-.4,h+1,.2,col('#8b5cf6'));return;}
 if(st===4){/* église : pierre pleine et hautes baies */mur(s.y0,h,c,LY.plain,4,4,.72);bandeau(s,h-.45,h,.35,col('#d8d0bd'));if(s.y0<1)bandeau(s,0,.9,.18,soft(c,.3));
  const haut=Math.min(h-2.5,11);if(s.rue||s.l>5)for(let u=2.4;u<s.l-1.4;u+=4.6){const x=s.ax+(s.bx-s.ax)*u/s.l+s.nx*.08,z=s.az+(s.bz-s.az)*u/s.l+s.nz*.08,a=Math.atan2(s.nx,s.nz);
   if(haut-3>s.y0){obox(x,z,a,1.3,.12,3,haut,col('#2c3a58'));obox(x,z,a,.8,.12,haut,haut+.7,col('#2c3a58'));obox(x+s.nx*.06,z+s.nz*.06,a,.09,.1,3,haut+.5,col('#c9bfa8'));obox(x+s.nx*.06,z+s.nz*.06,a,1.7,.22,2.75,3,col('#d8d0bd'));}}return;}
 if(st===5||st===11){const haut=4.2;mur(s.y0,h,c,LY.stone,3.4,haut,.72);bandeau(s,h-.45,h,.35,col('#d8d0bd'));if(s.y0<1)bandeau(s,0,.9,.18,soft(c,.3));return;}
 const gh=Math.min(st===2?2.8:3.6,h),ancien=(st===0||st===1)&&CA.district(s.ax,s.az)==='centre';
 if(s.y0<gh){
  if(st===0||st===1){if(s.rue&&s.l>3)mur(s.y0,gh,soft(c,.45),K.devanture,4.2,gh,.78);else{const l=ancien?LY.home:st?LY.brick:LY.stone;mur(s.y0,gh,soft(c,.25),l,3.2,gh,.7);if(s.nu)creux(s,s.y0,gh,soft(c,.25),l,3.2,gh,.7);}}
  else if(st===9)mur(s.y0,gh,soft(c,.3),LY.lobby,3.4,gh,.6);
  else mur(s.y0,gh,soft(c,.2),st===2?LY.home:st===8?LY.lobby:LY.stone,3,gh,.75);}
 if(h>gh+1.2){const layer=st===0?[LY.home,LY.home2,LY.home,ancien?LY.home2:LY.stone][sd*97%4|0]:st===2?(sd<.5?LY.home:LY.home2):st===1?(ancien?(sd<.5?LY.home:LY.home2):[LY.home,LY.office,LY.stone,LY.home2,LY.brick][sd*71%5|0]):st===8?LY.tverre:LY.stone;
  mur(Math.max(gh,s.y0),h,c,layer,st===0?2.7:3.1,st===2?2.8:3.1,.95);if(s.nu&&h>gh+1.2)creux(s,Math.max(gh,s.y0),h,c,layer,st===0?2.7:3.1,3.1,.95);}
 if(st===2){bandeau(s,h-.18,h,.2,col('#6a4a38'));return;}
 if(s.rue&&!s.habille&&h>gh+1.2)bandeau(s,gh-.08,gh+.16,.16,col('#d8d0bf'));
 if(h>7)bandeau(s,h-.34,h,st===0||st===9?.45:.25,col(st===0?'#cbbda4':'#d8d2c6'));}

/* ---------- toits ---------- */
/* contour rentré de d mètres ; null s'il se croise */
function rentrer(r,d){const n=r.length/2,o=[];for(let i=0;i<n;i++){const p=(i+n-1)%n,q=(i+1)%n,x=r[i*2],z=r[i*2+1];
  const nrm=(ax,az,bx,bz)=>{const l=Math.hypot(bx-ax,bz-az)||1;return[-(bz-az)/l,(bx-ax)/l];},a=nrm(r[p*2],r[p*2+1],x,z),b=nrm(x,z,r[q*2],r[q*2+1]),k=Math.max(.45,1+a[0]*b[0]+a[1]*b[1]);
  o.push(x+(a[0]+b[0])/k*d,z+(a[1]+b[1])/k*d);}
 for(let i=0;i<n;i++){const j=(i+1)%n;if(!CA.dansPoly([r],o[i*2],o[i*2+1]))return null;if((o[j*2]-o[i*2])*(r[j*2]-r[i*2])+(o[j*2+1]-o[i*2+1])*(r[j*2+1]-r[i*2+1])<0)return null;}
 return o;}
const TUILES=['#8a4a38','#b0603e','#6a382c','#4d5566','#3a404e','#6c7280','#9a7256'];
/* contour élargi de e mètres, angles raccordés d'onglet */
function elargir(r,e){const n=r.length/2,o=[],nrm=(i,j)=>{const ax=r[i*2],az=r[i*2+1],bx=r[j*2],bz=r[j*2+1],l=Math.hypot(bx-ax,bz-az)||1;return[(bz-az)/l,-(bx-ax)/l];};
 for(let i=0;i<n;i++){const a=nrm((i+n-1)%n,i),b=nrm(i,(i+1)%n),k=Math.max(.6,1+a[0]*b[0]+a[1]*b[1]);o.push(r[i*2]+(a[0]+b[0])/k*e,r[i*2+1]+(a[1]+b[1])/k*e);}
 return o;}
/* avant-toit : sous-face en bois et rive arrondie (deux pans dont les normales basculent), au lieu d'une arête vive */
function avantToit(r,o,h,couleur){const n=r.length/2,bois=K.col('#b08a66'),LY=K.LY;fin=true;
 for(let a=0;a<n;a++){const b=(a+1)%n,ax=r[a*2],az=r[a*2+1],bx=r[b*2],bz=r[b*2+1],l=Math.hypot(bx-ax,bz-az);if(l<1.2)continue;
  const nx=(bz-az)/l,nz=-(bx-ax)/l,Ax=o[a*2],Az=o[a*2+1],Bx=o[b*2],Bz=o[b*2+1],m=.07;
  quad([[bx,h-.14,bz],[ax,h-.14,az],[Ax,h-.17,Az],[Bx,h-.17,Bz]],[0,-1,0],bois,LY.plain);
  quad([[Bx,h-.17,Bz],[Ax,h-.17,Az],[Ax+nx*m,h-.09,Az+nz*m],[Bx+nx*m,h-.09,Bz+nz*m]],[nx*.8,-.6,nz*.8],couleur,LY.plain);
  quad([[Bx+nx*m,h-.09,Bz+nz*m],[Ax+nx*m,h-.09,Az+nz*m],[Ax,h+.01,Az],[Bx,h+.01,Bz]],[nx*.6,.8,nz*.6],couleur,LY.plain);}
 fin=false;}
function toit(anneaux,h,style,seed,plat){const{col,LY}=K,ardoise=col(style===4||style===5||style===11?'#4a505c':TUILES[seed*53%TUILES.length|0]),grave=col(['#9a9a98','#b0aaa0','#8b8d92'][seed*31%3|0]);
 if(!plat&&anneaux.length===1&&[0,1,2,4,5,12,9].includes(style)&&(h<22||style===4)&&(style!==1||seed<.55)){
  let d=style===4?5:style===2?2.6:2.2,i=null;for(let k=0;k<3&&!i;k++,d*=.6)i=rentrer(anneaux[0],d);
  if(i){d/=.6;const haut=h+Math.min(d*(style===4||style===5?1.25:.5+.75*(seed*17%1)),6.5),r=anneaux[0],n=r.length/2;
   const deb=style===0||style===1?.48:.3,o=elargir(r,deb);if(style===0||style===1)avantToit(r,o,h,col('#6a5040'));
   for(let a=0;a<n;a++){const b=(a+1)%n,ax=r[a*2],az=r[a*2+1],bx=r[b*2],bz=r[b*2+1],l=Math.hypot(bx-ax,bz-az)||1,nx=(bz-az)/l,nz=-(bx-ax)/l,pente=(haut-h)/(d+deb),m=Math.hypot(1,pente);
    quad([[o[b*2],h,o[b*2+1]],[o[a*2],h,o[a*2+1]],[i[a*2],haut,i[a*2+1]],[i[b*2],haut,i[b*2+1]]],[nx*pente/m,1/m,nz*pente/m],ardoise,LY.tiles,[[0,0],[l/2.4,0],[l/2.4,(haut-h)/1.6],[0,(haut-h)/1.6]],seed);}
   plafond([i],haut,ardoise,LY.plain);
   /* souches de cheminée */
   if(style<3)for(let k=0;k<2&&k*7<n+3;k++){const a=(k*3)%n,x=i[a*2],z=i[a*2+1];if(hasard(x,z)<.6)detail(()=>obox(x,z,hasard(z,x)*3,.9,.55,haut-.6,haut+1,col('#b08a70')));}
   return haut;}}
 plafond(anneaux,h,grave,LY.gravel);
 if(h>5&&anneaux[0].length<26)cotes(anneaux,(ax,az,bx,bz,nx,nz,l)=>{if(l>2)quad([[bx,h,bz],[ax,h,az],[ax,h+.55,az],[bx,h+.55,bz]],[-nx,0,-nz],grave,LY.plain);if(l>2)quad([[ax,h,az],[bx,h,bz],[bx,h+.55,bz],[ax,h+.55,az]],[nx,0,nz],grave,LY.plain);});
 return h;}

/* ---------- bâtiments ---------- */
/* altitude du plancher : celle de la porte d'un lieu du jeu s'il y en a une, sinon près du point le plus haut
   (au plus 70 cm enterrés en amont ; en aval un soubassement rattrape la pente) */
function plancher(r){let lo=1e9,hi=-1e9;const a=r[0];for(let i=0;i<a.length;i+=2){const j=(i+2)%a.length,n=Math.max(1,Math.ceil(Math.hypot(a[j]-a[i],a[j+1]-a[i+1])/5));for(let k=0;k<n;k++){const h=CA.alt(a[i]+(a[j]-a[i])*k/n,a[i+1]+(a[j+1]-a[i+1])*k/n);lo=Math.min(lo,h);hi=Math.max(hi,h);}}
 for(const p of Object.values(K.PLACES))if(p.mx!==undefined&&CA.bord(r,p.mx,p.mz).d<2)return CA.alt(p.mx,p.mz);
 return hi-Math.min(.7,(hi-lo)*.4);}
function soubassement(anneaux,base){const c=K.col('#a59e90');cotes(anneaux,(ax,az,bx,bz,nx,nz,len)=>{const n=Math.max(1,Math.ceil(len/4));for(let k=0;k<n;k++){const px=ax+(bx-ax)*k/n,pz=az+(bz-az)*k/n,qx=ax+(bx-ax)*(k+1)/n,qz=az+(bz-az)*(k+1)/n,y0=CA.alt(px,pz)-base,y1=CA.alt(qx,qz)-base;
   if(y0>-.04&&y1>-.04)continue;quad([[px,Math.min(y0,0)-.25,pz],[qx,Math.min(y1,0)-.25,qz],[qx,.02,qz],[px,.02,pz]],[nx,0,nz],c,K.LY.stone,[[0,0],[len/n/3,0],[len/n/3,-y1/3],[0,-y0/3]]);}});}
function batiments(){const{col,addPoly,builds}=K,C=CA.C;
 const lots=[];for(const o of C.b){const l={h:o[0]/10,style:o[1],r:o[2].map(CA.metres),rdc:o[3]?o[3].map(a=>a.map(CA.metres)):null,piliers:o[4]||null};
  /* la vue de départ est composée à part (rue.js) : on garde seulement ce qui dépasse de sa zone */
  if((l.style===0||l.style===1)&&!l.rdc&&l.h>6)l.h+=(hasard(l.r[0][0]*.37,l.r[0][1]*.53)-.5)*2.8;
  const parts=G.rue.decoupe(l.r);if(!parts)lots.push(l);else for(const r of parts)lots.push({h:l.h,style:l.style,r,rdc:null,piliers:null});}
 /* bâtiments photographiés : leur vraie hauteur, lue sur les photos */
 for(const l of lots){const h=G.pano.hauteur(l.r);if(h){l.h0=l.h;l.h=h;}}
 for(const l of lots){l.base=plancher(l.r);
  if(l.rdc){for(const a of l.rdc){l.col=addPoly(a,l.h);l.col.sol=l.base;}/* les étages au-dessus du portique : on passe dessous, on marche dessus */const v=addPoly(l.r,l.h,'voute');v.y0=3.9;v.sol=l.base;for(const b of[l.col])b.sol=l.base;}else{l.col=addPoly(l.r,l.h,l.style===4||l.style===5||l.style===11?'monument':'bati');l.col.sol=l.base;}}
 /* un autre volume aussi haut couvre-t-il ce point ? */
 const couvert=(x,z,moi)=>{let h=0;const s=moi.sol;for(const b of G.world.near(x,z,.1))if(b!==moi&&b.p&&b.tag!=='gardecorps'&&b.y0===undefined&&G.world.dedans(b,x,z))h=Math.max(h,(b.sol===undefined?CA.alt(x,z):b.sol)+b.h-s);return h;};
 const rue=(x,z,nx,nz)=>{for(const d of[2,4,6.5]){const s=CA.sol(x+nx*d,z+nz*d);if(s===SOL.route||s===SOL.trottoir||s===SOL.pieton)return true;}return false;};
 let echelles=0;
 /* habillages déjà posés : la carte a des bâtiments en double, deux devantures au même nu se battraient à l'écran */
 const poses=[];
 const HABILLES=[0,1,2,9,12];
 const doublons=(ax,az,bx,bz,nx,nz,len)=>poses.filter(p=>{if(p.nx*nx+p.nz*nz<.98)return false;const d=(x,z)=>Math.abs((x-p.ax)*p.nx+(z-p.az)*p.nz);if(d(ax,az)>.5||d(bx,bz)>.5)return false;
  const t=(x,z)=>((x-p.ax)*(p.bx-p.ax)+(z-p.az)*(p.bz-p.az))/p.l,u=t(ax,az),v=t(bx,bz);return Math.min(p.l,Math.max(u,v))-Math.max(0,Math.min(u,v))>len*.5;});
 lots.forEach((l,k)=>CA.poser(l.base,()=>{const r=l.r,seed=hasard(r[0][0],r[0][1]),st=l.style,h=l.h;let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(let i=0;i<r[0].length;i+=2){x0=Math.min(x0,r[0][i]);x1=Math.max(x1,r[0][i]);z0=Math.min(z0,r[0][i+1]);z1=Math.max(z1,r[0][i+1]);}
  const color=col(l.piliers?BOIGNE[seed*97%BOIGNE.length|0]:st===0||st===1&&seed*37%1<.6?ENDUITS[seed*193%ENDUITS.length|0]:st===1||st===12?MODERNES[seed*157%MODERNES.length|0]:st===2?ENDUITS[(seed*89%4|0)+3]:st===3?'#c4c6c4':st===4?'#cfc4ab':st===5||st===11?'#c2b69c':st===7?'#e6cfa0':st===8?'#e4e4e0':st===9?'#e8c374':st===10?'#b8b2a6':'#d8d4cc');
  const mince=st===0||st===1||st===2||st===9||st===12;
  let fiche=null;const pan=(ax,az,bx,bz,nx,nz,len,y0,haut)=>{let y=y0;const c1=couvert(ax+(bx-ax)*.25+nx*.35,az+(bz-az)*.25+nz*.35,l.col),c2=couvert(ax+(bx-ax)*.75+nx*.35,az+(bz-az)*.75+nz*.35,l.col),c=Math.min(c1,c2);
    if(c>=haut-.5)return;if(c>y)y=c;
    /* façade réelle : la photo à la place de tout habillage */
    const photo=G.pano.pan(ax,az,bx,bz);if(photo){G.pano.poser(photo,ax,az,bx,bz,nx,nz,y,haut);return;}
    const sr=y<1&&len>2.4&&rue((ax+bx)/2,(az+bz)/2,nx,nz);
    /* les portes des lieux du jeu gardent leur enseigne : pas d'habillage devant */
    const lieu=Object.values(K.PLACES).some(p=>{if(p.mx===undefined)return false;const t=clamp(((p.mx-ax)*(bx-ax)+(p.mz-az)*(bz-az))/(len*len),0,1);return Math.hypot(ax+(bx-ax)*t-p.mx,az+(bz-az)*t-p.mz)<2;});
    /* maisons et immeubles sans photo : habillés avec les éléments photographiés du quartier (habillage.js) */
    if(G.habit.pret&&HABILLES.includes(st)&&!l.piliers){const av=doublons(ax,az,bx,bz,nx,nz,len);if(av.some(p=>p.haut>=haut-.3))return;poses.push({ax,az,bx,bz,nx,nz,l:len,haut});const o=.03*av.length;
      G.habit.poser({ax:ax+nx*o,az:az+nz*o,bx:bx+nx*o,bz:bz+nz*o,nx,nz,y0:y,h:haut,rue:sr,porte:lieu,R:l.R||(l.R=G.habit.recette((x0+x1)/2,(z0+z1)/2,st,seed))});return;}
    const haute=y>1,libre=haut-y-(haute?0:4.2),ne=Math.round(libre/3.1);
    /* centre ancien : volets, balcons, fenêtres et devantures devant chaque mur sur rue */
    const pose=st===0&&len>=4.5&&y<4.5&&!lieu&&G.bati.pret&&ne>=1&&ne<=5&&(sr||haute&&rue((ax+bx)/2,(az+bz)/2,nx,nz));
    const kit=!pose&&sr&&mince&&builds.length<4090;
    if(kit){if(!fiche){fiche={id:builds.length+1,x0,z0,x1,z1,bays:[],mesh:null};builds.push(fiche);}K.city(fiche);}
    const bas=pose&&!haute?4.2*haut/(4.2+ne*3.1):0;
    api.facade(K,{ax,az,bx,bz,nx,nz,l:len,y0:Math.max(y,bas),h:haut,style:st,seed,color,rue:sr,habille:pose,nu:!pose&&!kit&&len>2.2&&(st===0||st===1)&&CA.district(ax,az)==='centre'});K.city(null);
    const avant=pose?doublons(ax,az,bx,bz,nx,nz,len):[];
    if(pose&&!avant.some(p=>p.haut>=haut-.3)){poses.push({ax,az,bx,bz,nx,nz,l:len,haut});const o=.16+.09*avant.length,parts=len>15&&!haute?Math.round(len/10):1;
     for(let q=0;q<parts;q++){const u=q/parts,v=(q+1)/parts,qx=ax+(bx-ax)*u+nx*o,qz=az+(bz-az)*u+nz*o;
      /* chaque maison : sa couleur, ses volets, sa largeur de travée, ses étages et son rez-de-chaussée */
      const g=n=>hasard(qx*.131+n*3.7,qz*.173-n*1.9),n=Math.max(1,ne-(parts>1&&g(1)>.62?1:0)),ey=haute?libre/(n*3.1):(haut-y)/(4.2+n*3.1),t=g(2),variante=t<.34?0:t<.58?1:t<.82?2:3;
      G.bati.facade(qx,qz,ax+(bx-ax)*v+nx*o,az+(bz-az)*v+nz*o,{habillage:true,style:'italien',couleur:q&&!l.piliers?col(ENDUITS[g(3)*ENDUITS.length|0]).getHex():color.getHex(),volets:l.piliers?VOLETS_BOIGNE:VOLETS[g(4)*VOLETS.length|0],variante,travee:3.9+g(5)*2,socle:SOCLES[g(6)*SOCLES.length|0],etages:n,toit:'plat',collision:false,appliques:false,stores:!l.piliers&&g(7)<.4?.45:0,sansRdc:haute,ey,base:haute?y-4.2*ey:y,graine:Math.floor(seed*9973+len*31+q*101)});}}
    };
  if(l.rdc){const g=3.9;for(const a of l.rdc)cotes(a,(ax,az,bx,bz,nx,nz,len)=>pan(ax,az,bx,bz,nx,nz,len,0,g));
   cotes(r,(ax,az,bx,bz,nx,nz,len)=>{pan(ax,az,bx,bz,nx,nz,len,g,h);});plafond(r,g,col('#d9c7a4'),K.LY.plain,true);arcades(l,color);}
  else cotes(r,(ax,az,bx,bz,nx,nz,len)=>pan(ax,az,bx,bz,nx,nz,len,0,h));
  /* quelques toits plats avec une échelle, côté cour ou côté rue */
  let plat=false;
  /* (hauteur d'avant les photos : les mêmes bâtiments gardent leur échelle) */
  const h0=l.h0||h;if(echelles<40&&mince&&!l.rdc&&h0>5.5&&h0<11.5&&k%7===3){const a=r[0],n=a.length/2;for(let i=0;i<n;i++){const j=(i+1)%n,ax=a[i*2],az=a[i*2+1],bx=a[j*2],bz=a[j*2+1],len=Math.hypot(bx-ax,bz-az);if(len<4)continue;
     const nx=(bz-az)/len,nz=-(bx-ax)/len,mx=(ax+bx)/2,mz=(az+bz)/2,x=mx+nx*.55,z=mz+nz*.55,tx=mx-nx*1.6,tz=mz-nz*1.6;
     if(CA.sol(x,z)===SOL.eau||couvert(x+nx*.6,z+nz*.6,l.col)||!CA.dansPoly(r,tx,tz))continue;
     const ang=Math.atan2(nx,nz),ux=Math.cos(ang),uz=-Math.sin(ang),fer=col('#3a3f48'),sol=CA.alt(x,z)-l.base;for(const u of[-.3,.3])obox(x-nx*.4+ux*u,z-nz*.4+uz*u,ang,.07,.07,sol,h+1,fer);for(let y=sol+.4;y<h+.4;y+=.34)obox(x-nx*.4,z-nz*.4,ang,.6,.05,y,y+.05,fer);
     G.world.ladders.push({x,z,top:h-sol,tx,tz,ang:Math.atan2(-nx,-nz)});echelles++;plat=true;break;}}
  soubassement(r,l.base);if(l.rdc)for(const a of l.rdc)soubassement(a,l.base);
  toit(r,h,st,seed,plat||st===3||st===8||st===13);}));}
/* rue de Boigne : piliers et arcs sous les étages, on marche dessous */
function arcades(l,color){const pierre=K.col(G.bati.pret?'#a9a59c':'#d9c9a6'),P=l.piliers.map(([x,z,a])=>[x/10,z/10,a]);
 for(let i=0;i<P.length;i++){const[x,z,a]=P[i];obox(x,z,a,.6,.6,Math.min(0,CA.alt(x,z)-CA.fixe-.2),3,pierre,K.LY.stone);obox(x,z,a,.74,.74,2.75,3,pierre);K.addBox(x-.28,z-.28,x+.28,z+.28,3,'pilier');
  const q=P[i+1];if(!q||Math.abs(q[2]-a)>.02)continue;const dx=q[0]-x,dz=q[1]-z,d=Math.hypot(dx,dz);if(d>5.5||d<1.5)continue;
  const nx=Math.sin(a),nz=Math.cos(a),N=8,pt=u=>[x+dx*u,z+dz*u],fl=u=>2.95+.7*Math.sin(Math.PI*u),
   face=(u,v)=>{const A=pt(u),B=pt(v),ex=nx*.3,ez=nz*.3,Q=[[A[0]+ex,fl(u),A[1]+ez],[B[0]+ex,fl(v),B[1]+ez],[B[0]+ex,3.9,B[1]+ez],[A[0]+ex,3.9,A[1]+ez]];
    /* le sens du tour dépend du sens de la suite de piliers */
    quad((dx*nz-dz*nx)>0?Q:[Q[1],Q[0],Q[3],Q[2]],[nx,0,nz],color);};
  if(G.bati.pret){ /* la face suit l'arc de la photo ; la rue doit être à droite en allant du premier au second pilier */
   const A=[x+nx*.31,z+nz*.31],B=[q[0]+nx*.31,q[1]+nz*.31];if((-dz*nx+dx*nz)>0)G.bati.arc(A[0],A[1],B[0],B[1],3.9,BOIGNE[0]);else G.bati.arc(B[0],B[1],A[0],A[1],3.9,BOIGNE[0]);}
  else for(let k=0;k<N;k++)face(k/N,(k+1)/N);}}

/* ---------- les lieux du jeu : porte, enseigne, store ; terrains ---------- */
/* lieux sans rien à y faire à la porte : on ne les dessine pas comme une entrée */
const FERMES=['banque','kross','bijou','musee','entrepot'];
function lieux(){const{col,sign,addPoly,PLACES}=K;
 for(const id in PLACES){const p=PLACES[id];if(['basket','kart','lot','gare','belvedere'].includes(id))continue;const a=p.ang,cx=p.mx+p.nx*.12,cz=p.mz+p.nz*.12,tx=Math.cos(a),tz=-Math.sin(a),c=col(p.color);
  if(FERMES.includes(id)){CA.poser(CA.alt(p.mx,p.mz),()=>{/* rideau métallique baissé sur toute la devanture, sans store : manifestement fermé */
   const l=Math.min(p.l-1,5);obox(cx,cz,a,l,.22,0,2.85,col('#8b8f96'));for(let y=.25;y<2.8;y+=.22)obox(cx+p.nx*.12,cz+p.nz*.12,a,l,.05,y,y+.05,col('#5f636b'));obox(cx,cz,a,l+.3,.34,2.85,3.05,col('#4a4e55'));
   sign(p.mx+p.nx*.35,4.15,p.mz+p.nz*.35,a,Math.min(p.l,6),p.name,'#aab0b8');});continue;}
  CA.poser(CA.alt(p.mx,p.mz),()=>{
  obox(cx,cz,a,2.5,.3,0,2.85,col('#20242e'));for(const u of[-.55,.55])obox(cx+p.nx*.06+tx*u,cz+p.nz*.06+tz*u,a,1,.24,.08,2.5,col('#4a6478'));
  obox(p.mx+p.nx*.6,p.mz+p.nz*.6,a,Math.min(p.l-1,6),1.2,3.02,3.2,c);
  sign(p.mx+p.nx*.35,4.15,p.mz+p.nz*.35,a,Math.min(p.l,9),p.name,p.color);});
  /* paillasson à la couleur du lieu : ici, on peut entrer */
  obox(p.mx+p.nx*1.1,p.mz+p.nz*1.1,a,2.4,1.5,.08,.13,c);obox(p.mx+p.nx*1.1,p.mz+p.nz*1.1,a,2,1.1,.13,.14,col('#2b2f37'));}
 /* gare : abri et banc au départ */
 {const p=PLACES.gare,x=p.x-3.4,z=p.z,m=col('#2b2f37');for(const u of[-2.5,2.5])obox(x,z+u,0,.14,.14,0,2.75,m);obox(x+.6,z,0,2,5.6,2.75,2.88,col('#c9ccd1'));obox(x+.2,z,0,.45,4.4,.42,.5,col('#8a5a34'));obox(x-.25,z,0,.08,5,.4,2.4,col('#5d7584'));addPoly(rectPoly(x,z,0,.7,5.4),2.9,'abri');sign(x+1.7,3.3,z,Math.PI/2,3.8,'GARE DE CHAMBÉRY','#23c4d8');}
 {const p=PLACES.basket,x=p.x,z=p.z,b=gnd(x,z),sol=col('#ff9a70'),blanc=col('#eef1f7');gface(b,[[x-11,.07,z+8],[x+11,.07,z+8],[x+11,.07,z-8],[x-11,.07,z-8]],[0,1,0],sol,5);
  gface(b,[[x-.08,.09,z+7],[x+.08,.09,z+7],[x+.08,.09,z-7],[x-.08,.09,z-7]],[0,1,0],blanc,4);
  for(const s of[-1,1]){const hx=x+s*9.5;obox(hx,z,0,.24,.24,0,3.2,col('#5a6074'));obox(hx-s*.3,z,0,.16,2,2.7,4,col('#ffffff'));obox(hx-s*.75,z,0,.6,.6,3.02,3.08,col('#ff6a14'));K.addBox(hx-.2,z-.2,hx+.2,z+.2,4);}}
 {const p=PLACES.kart,x=p.x,z=p.z,b=gnd(x,z),rx=23,rz=15;gface(b,[[x-27,.07,z+19],[x+27,.07,z+19],[x+27,.07,z-19],[x-27,.07,z-19]],[0,1,0],col('#b4b8c4'),0);
  for(let k=0;k<30;k++){const a=k/30*6.283;obox(x+Math.cos(a)*rx*.45,z+Math.sin(a)*rz*.45,a,1.1,1.1,0,1,col(k%2?'#e8313f':'#ffffff'));}
  addPoly(rectPoly(x,z,0,rx*.9,rz*.9),1,'kart');p.track={cx:x,cz:z,rx:rx*.75,rz:rz*.75};p.x=x;p.z=z-rz-3;obox(x-7,z+rz+3,0,.3,.3,0,3.4,col('#5a6074'));obox(x+7,z+rz+3,0,.3,.3,0,3.4,col('#5a6074'));sign(x,4,z+rz+3,Math.PI,14,'TURBO PISTE','#ff2fa0');}
 {const p=PLACES.lot,x=p.x,z=p.z,o=col('#ff6a14');for(let u=-10;u<=10;u+=2.5){obox(x+u,z-8,0,.2,.2,0,1.2,o);obox(x+u,z+8,0,.2,.2,0,1.2,o);}obox(x-5,z,0,4,6,0,2.4,col('#e8b23a'),K.LY.container);addPoly(rectPoly(x-5,z,0,4,6),2.4);sign(x,2.4,z-8.2,Math.PI,5,'À VENDRE','#ffd166');}
 {const p=PLACES.belvedere,x=p.x,z=p.z,bois=col('#8a6a48');obox(x,z-4,0,12,9,0,.3,col('#b9936a'),K.LY.planks);for(let u=-6;u<=6;u+=3)obox(x+u,z-8.4,0,.2,.2,.3,1.35,bois);obox(x,z-8.4,0,12.2,.16,1.2,1.35,bois);sign(x+6.5,2,z-6,-Math.PI/2,3,'LE BELVÉDÈRE','#19b37a');}}

/* ---------- arbres, lampadaires, bancs, voitures garées, wagons, fontaines ---------- */
function mobilier(){const{col,rng,tree,lampadaire,meuble,garee,addPoly}=K,C=CA.C,R=rng(73011),niveau=K.niveau;
 const pres=(x,z)=>{for(const[dx,dz]of[[5,0],[-5,0],[0,5],[0,-5]]){const s=CA.sol(x+dx,z+dz);if(s===SOL.route||s===SOL.trottoir||s===SOL.pieton)return true;}return false;};
 let proches=0;const max={low:120,mid:260,high:700}[niveau]||260;
 C.arbres.forEach(([x,z],i)=>{x/=10;z/=10;if(G.rue.dans(x,z,2))return;if(niveau==='low'&&i%2)return;const p=pres(x,z)&&proches<max&&hasard(x,z)<.7;if(p)proches++;const pin=z>1300&&R()<.45;CA.poser(CA.alt(x,z),()=>tree(x,z,.7+R()*.45,pin?'pine':'oak',R,!p||pin));});
 /* le modèle détaillé (900 triangles) est réservé au niveau haut */
 for(const[x,z,a]of C.lampes){if(G.rue.dans(x/10,z/10))continue;if(niveau==='high')lampadaire(x/10,z/10,a);else K.lampeSimple(x/10,z/10,a);}
 for(const[x,z,a]of C.bancs){if(G.rue.dans(x/10,z/10))continue;meuble('painted_wooden_bench',x/10,z/10,a);}
 for(const[x,z,a]of C.garees.slice(0,{low:20,mid:36,high:110}[niveau]||36))if(!G.rue.dans(x/10,z/10,3))garee(x/10,z/10,a,R);
 /* un train à quai, au nord de la gare */
 {let best=null,bd=1e9;for(const r of C.rails){const p=CA.metres(r);for(let i=0;i+3<p.length;i+=2){const l=Math.hypot(p[i+2]-p[i],p[i+3]-p[i+1]),d=Math.hypot((p[i]+p[i+2])/2-762,(p[i+1]+p[i+3])/2-300);if(l>40&&d<bd){bd=d;best=[p[i],p[i+1],p[i+2],p[i+3],l];}}}
  if(best){const[ax,az,bx,bz,l]=best,ang=Math.atan2(bx-ax,bz-az);for(let u=12,k=0;u+8<l&&k<4;u+=17.5,k++){const x=ax+(bx-ax)*u/l,z=az+(bz-az)*u/l;obox(x,z,ang,2.8,16.5,1,3.6,col('#d8dde4'));obox(x,z,ang,2.85,15.5,2,2.9,col('#1d2b3a'));obox(x,z,ang,2.86,16.5,1.15,1.45,col('#2f6bff'));obox(x,z,ang,2.3,13,.25,1,col('#2b2f37'));obox(x,z,ang,2.5,15.5,3.6,3.85,col('#9aa3ad'));addPoly(rectPoly(x,z,ang,2.8,16.5),3.8,'train');}}}}

/* ---------- montagnes : le relief réel, ramené à 800-890 m de la caméra avec les mêmes angles ---------- */
function montagnes(scene){const M=CA.C.mont,AZ=M.h[0].length,D=M.d,R=d=>790+100*Math.sqrt((d-D[0])/(D[D.length-1]-D[0])),p=[],c=[],k=[],idx=[];
 const pt=(a,i)=>{const d=D[i],h=M.h[i][(a+AZ)%AZ]*1.3,an=a/AZ*6.2832,r=R(d);return[Math.sin(an)*r,h*r/d,Math.cos(an)*r,h,d,an];};
 const sun=[-.55,.62,.55],teinte=(h,pente,bruit)=>{const vert=h<150?[.34,.46,.17]:h<750?[.19,.34,.13]:[.27,.38,.19],roc=[.58,.57,.55];let t=clamp((pente-.65)*2.6,0,1);if(h>760)t=Math.max(t,clamp((h-760)/220,0,.9)*(bruit>.3?1:.35));/* teintes lues comme des couleurs d'écran, converties en linéaire *//* au-delà de 2 300 m environ (Belledonne) : les névés */const neige=clamp((h-2380)/350,0,1)*(bruit>.25?1:.5);return vert.map((v,j)=>Math.pow(lerp(lerp(v,roc[j],t),[.93,.95,.98][j],neige)*(.95+.1*bruit),2.2));};
 for(let i=D.length-1;i>=0;i--){const base=p.length/3;for(let a=0;a<=AZ;a++){const q=pt(a,i),av=pt(a,Math.min(D.length-1,i+1)),ar=pt(a,Math.max(0,i-1)),g=pt(a+1,i),dr=(M.h[Math.min(D.length-1,i+1)][a%AZ]-M.h[Math.max(0,i-1)][a%AZ])/(D[Math.min(D.length-1,i+1)]-D[Math.max(0,i-1)]),
     dt=(g[3]-q[3])/(q[4]*6.2832/AZ),an=q[5],nx=-dr*Math.sin(an)-dt*Math.cos(an),nz=-dr*Math.cos(an)+dt*Math.sin(an),l=Math.hypot(nx,1,nz),ombre=clamp(((nx*sun[0]+sun[1]+nz*sun[2])/l-.25)*1.2,0,1)*.8+.45,col=teinte(q[3],Math.hypot(dr,dt),hasard(a,i));
    p.push(q[0],q[1],q[2]);c.push(col[0]*ombre,col[1]*ombre,col[2]*ombre);k.push(clamp(.04+q[4]/34000,0,.75));
    p.push(q[0],Math.min(q[1],-60),q[2]);c.push(col[0]*.8,col[1]*.8,col[2]*.8);k.push(clamp(.18+q[4]/34000,0,.8));}
  /* du plus lointain au plus proche : le proche recouvre (pas de test de profondeur) */
  if(i<D.length-1){const loin=base-(AZ+1)*2;for(let a=0;a<AZ;a++){const n=base+a*2,f=loin+a*2;idx.push(f,n,f+2,f+2,n,n+2);}}
  for(let a=0;a<AZ;a++){const n=base+a*2;idx.push(n,n+1,n+2,n+2,n+1,n+3);}}
 /* teintes adoucies d'une colonne à l'autre : sans cela les versants proches sont rayés de haut en bas */
 {const c0=c.slice(),W=AZ+1;for(let b=0;b<D.length;b++)for(let a=0;a<=AZ;a++)for(let e=0;e<2;e++)for(let j=0;j<3;j++){let t=0;for(let o=-4;o<=4;o++)t+=c0[((b*W+(a+o+AZ)%AZ)*2+e)*3+j]*(5-Math.abs(o));c[((b*W+a)*2+e)*3+j]=t/25;}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('aK',new T.Float32BufferAttribute(k,1));g.setIndex(idx);
 montMat=new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,depthTest:false,depthWrite:false,fog:false,uniforms:{uB:{value:new T.Color('#a9bfd6')},uL:{value:1},uPlus:{value:0}},
  vertexShader:'attribute float aK;varying vec3 vC,vP;varying float vK;void main(){vC=color;vK=aK;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 uB;uniform float uL,uPlus;varying vec3 vC,vP;varying float vK;float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){vec2 q=vec2(atan(vP.x,vP.z)*800.,vP.y);float g=n(q*.22)*.6+n(q*.7)*.4,s=n(vec2(q.x*.3,q.y*.22));float roche=smoothstep(.02,.09,vC.r-.14);vec3 m=vC*mix(.72+.56*g,.78+.44*s,roche);gl_FragColor=vec4(mix(m*uL,uB,clamp(vK+uPlus,0.,1.)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 mont=new T.Group();const m=new T.Mesh(g,montMat);m.frustumCulled=false;m.renderOrder=-5;mont.add(m);
 /* la Croix du Nivolet, grossie pour qu'on la devine */
 {const[ex,sud,h]=M.croix,d=Math.hypot(ex,sud),r=792,y=h*r/d,x=ex/d*r,z=sud/d*r,an=Math.atan2(ex,sud),mc=new T.MeshBasicMaterial({color:0xf2ead8,depthTest:false,depthWrite:false,fog:false});
  for(const[w,hh,dy]of[[1.3,13,6],[7,1.3,9]]){const q=new T.Mesh(new T.PlaneGeometry(w,hh),mc);q.position.set(x,y+dy,z);q.rotation.y=an+Math.PI;q.renderOrder=-4;q.frustumCulled=false;mont.add(q);}}
 scene.add(mont);}

const api={
 build(k){K=k;sols();marquages();batiments();lieux();mobilier();G.monuments&&G.monuments.build(K,api.outils);return api;},
 apres(scene){G.pano.finir(scene);G.habit.finir(scene,K.U);montagnes(scene);},
 /* l'eau : la Leysse et ses affluents, sous les ponts compris */
 eau(){const p=[];for(const a of CA.C.riviere)triangles(a.map(CA.metres),(u,v,w)=>CA.decouper([u.x,u.y],[v.x,v.y],[w.x,w.y],(...q)=>{for(const[x,z]of q)p.push(x,CA.alt(x,z),z);}));const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));return g;},
 update(cam,nuit,fog){if(!mont)return;const c=cam.position||cam;mont.position.set(c.x,c.y-4,c.z);montMat.uniforms.uB.value.copy(fog.color).lerp(bleu,.75*(1-nuit));montMat.uniforms.uL.value=1-.82*nuit;montMat.uniforms.uPlus.value=clamp((450-fog.far)/500,0,.7);},
 facade,
 outils:{ville,quad,obox,cyl,rectPoly,plafond,cotes,triangles,gnd,gface}
};
return api;
})();
