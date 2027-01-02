/* La vue de départ : la rue de Boigne vers le nord-est, montagnes dans l'axe, composée d'après l'image de référence.
   Repère local : u = mètres devant le joueur au départ, v = mètres à sa droite.
   Dans cette zone, la carte ne pose ni maisons ni mobilier : tout est composé ici avec le kit (bati.js). */
'use strict';
G.rue=(()=>{
const CAP=Math.atan2(150,118),F=[Math.sin(CAP),-Math.cos(CAP)],R=[Math.cos(CAP),Math.sin(CAP)],O=[799.4,964.6],YAW=Math.atan2(F[0],F[1]);
const P=(u,v)=>[O[0]+F[0]*u+R[0]*v,O[1]+F[1]*u+R[1]*v];
const uv=(x,z)=>[(x-O[0])*F[0]+(z-O[1])*F[1],(x-O[0])*R[0]+(z-O[1])*R[1]];
const U0=-30,U1=96,V0=-30,V1=30;
const dans=(x,z,m)=>{const[u,v]=uv(x,z);m=m||0;return u>U0-m&&u<U1+m&&v>V0-m&&v<V1+m;};
/* découpe une maison de la carte (contour puis cours, en x,z à plat) : null si elle est hors de la zone,
   sinon les morceaux qui dépassent (avant, après, à gauche, à droite) */
function coupe(a,k,lim,sens){const out=[],n=a.length/2,val=i=>(uv(a[i*2],a[i*2+1])[k]-lim)*sens;
 for(let i=0;i<n;i++){const j=(i+1)%n,p=val(i),q=val(j);if(p>=0)out.push(a[i*2],a[i*2+1]);if((p<0)!==(q<0)){const t=p/(p-q);out.push(a[i*2]+(a[j*2]-a[i*2])*t,a[i*2+1]+(a[j*2+1]-a[i*2+1])*t);}}
 return out.length>=6?out:null;}
function decoupe(r){let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;const a=r[0];for(let i=0;i<a.length;i+=2){const[u,v]=uv(a[i],a[i+1]);u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);}
 if(u1<=U0||u0>=U1||v1<=V0||v0>=V1)return null;
 const morceaux=[[[0,U0,-1]],[[0,U1,1]],[[0,U0,1],[0,U1,-1],[1,V0,-1]],[[0,U0,1],[0,U1,-1],[1,V1,1]]],res=[];
 for(const plans of morceaux){const anneaux=[];for(let i=0;i<r.length;i++){let c=r[i];for(const[k,l,s]of plans){c=c&&coupe(c,k,l,s);}
   if(c){let A=0;for(let j=0;j<c.length;j+=2){const m=(j+2)%c.length;A+=c[j]*c[m+1]-c[m]*c[j+1];}if(Math.abs(A)>(i?4:30))anneaux.push(c);else if(!i)break;}else if(!i)break;}
  if(anneaux.length)res.push(anneaux);}
 return res;}
/* le joueur commence ici */
G.CARTE.pts.depart[0]=O[0];G.CARTE.pts.depart[1]=O[1];
/* cap d'un objet dont l'axe x (ou z) doit suivre une direction */
const axeX=d=>Math.atan2(-d[1],d[0]),axeZ=d=>Math.atan2(d[0],d[1]);
function poser(K){const B=G.bati,col=K.col;
 /* ---------- sol ---------- */
 const sol=(u0,u1,v0,v1,y,c,surf)=>{const pas=24,n=Math.max(1,Math.ceil((u1-u0)/pas)),cc=col(c);
  for(let i=0;i<n;i++){const a=u0+(u1-u0)*i/n,b=u0+(u1-u0)*(i+1)/n,q=[P(a,v0),P(a,v1),P(b,v1),P(b,v0)],m=P((a+b)/2,(v0+v1)/2);K.B(m[0],m[1],'ground');const g=K.chunk(m[0],m[1]).b.gnd;
   for(const[i_,j_,k_]of[[0,1,2],[0,2,3]])G.carte.decouper(q[i_],q[j_],q[k_],(...t)=>{for(const p of t){g.p.push(p[0],y+G.carte.alt(p[0],p[1]),p[1]);const n_=G.carte.normale(p[0],p[1]);g.n.push(n_[0],n_[1],n_[2]);g.c.push(cc.r,cc.g,cc.b);g.u.push(0,0);g.s.push(surf);}});}};
 const dalle='#efe9dd',trottoir='#dcd9d3',route='#e4e4e8',blanc='#f2f2ee',jaune='#f5bd2a';
 sol(U0,U1,V0,V1,.085,trottoir,1);
 sol(U0,U1,-12.5,-.7,.098,route,0);sol(22.5,32,-.7,V1,.099,route,0);
 sol(U0,22.5,-.7,2.9,.11,dalle,9);sol(32,U1,-.7,3.5,.11,dalle,9);sol(U0,22.5,2.9,13.5,.1,route,0);
 sol(U0,22.5,13.5,15.6,.112,trottoir,1);sol(U0,U1,-20,-12.26,.215,trottoir,1);/* trottoir surélevé, bordure posée par mouvement.js */
 for(const[a,b]of[[U0,22.5],[32,U1]]){sol(a,b,-.86,-.62,.118,blanc,4);sol(a,b,-12.66,-12.42,.12,'#d8d4cc',6);}
 sol(U0,22.5,2.9,3.06,.12,'#d8d4cc',6);
 for(let u=U0+2;u<U1-3;u+=6)if(u<17||u>24)sol(u,u+2.4,-6.72,-6.54,.104,jaune,4);
 for(let u=25;u<U1-3;u+=5)sol(u,u+1.8,-3.75,-3.62,.104,blanc,4);
 for(let v=-11.8;v<-1.4;v+=1.15)sol(18.4,21.6,v,v+.55,.105,blanc,4);
 for(let u=-9.6;u<20;u+=3.25)sol(u,u+.13,3.5,8.8,.108,blanc,4);sol(-12,20,8.75,8.88,.108,blanc,4);
 /* ---------- maisons à arcades ---------- */
 const socle='#bdb6a8',rangee=(a,b,prof,L)=>B.rangee(a[0],a[1],b[0],b[1],prof,L),volets='#7d8a7c',m=(l,couleur,etages,o)=>Object.assign({l,style:'arcades',socle,couleur,couleur2:volets,etages,graine:Math.round(l*13+etages*7+couleur.charCodeAt(2))},o);
 /* les passages entre les maisons sont les vraies ruelles de la carte */
 rangee(P(-28,-16.5),P(-15.5,-16.5),13,[m(13,'#cf9a58',3)]);
 rangee(P(-7.5,-16.5),P(47,-16.5),13,[m(24,'#d6a75c',4),m(16,'#ddbc78',4),m(15,'#d4978a',3)]);
 rangee(P(55,-16.5),P(94,-16.5),13,[m(17,'#e4d4ae',3),m(12,'#cf9a58',3),m(10,'#dcb592',3)]);
 B.ilot([P(33,3.6),P(52,3.6),P(52,16),P(33,16)],{style:'arcades',etages:3,couleur:'#dfae5a',socle,couleur2:volets,graine:19,chaines:false});
 rangee(P(59,3.6),P(52,3.6),12,[m(7,'#d4978a',3)]);
 rangee(P(94,3.6),P(66,3.6),13,[m(14,'#e4d4ae',3),m(14,'#d4978a',3)]);
 rangee(P(22,15.6),P(-5,15.6),12,[m(17,'#d28a78',3),m(10,'#ddbc78',3)]);
 rangee(P(-13,15.6),P(-27,15.6),12,[m(14,'#e4d4ae',3)]);
 /* ---------- arbres, lampadaires ---------- */
 const arbre=(u,v,s)=>{const p=P(u,v);B.objet('platane',p[0],p[1],{y:.1,ry:(u*7)%6,s,c:'#f0ffb8'});K.addBox(p[0]-.3,p[1]-.3,p[0]+.3,p[1]+.3,4);};
 for(const[u,v,s]of[[36,-11.6,1.12],[47,-11.6,1],[60,-11.6,1.08],[73,-11.6,1],[86,-11.6,1.05],[38,1.6,.95],[66,2.2,1],[84,2.2,.95]])arbre(u,v,s);
 for(const[u,v]of[[-6,-11.9],[25,-11.9],[55,-11.9],[82,-11.9],[24,14.2],[55,2.6],[78,2.6],[-9,14.6]]){const p=P(u,v);K.lampadaire(p[0],p[1],axeZ(v<0?R:[-R[0],-R[1]]));}
 /* ---------- barrières et voitures ---------- */
 const barre=(u,v,d,s)=>{const p=P(u,v);B.objet('barriere',p[0],p[1],{y:.1,ry:axeX(d||F),s:s||1});K.addPoly(K.rect(p[0],p[1],axeZ(d||F),.5,2*(s||1)),.9,'garee');};
 barre(-1.3,3.5);barre(14.2,3.4,F,.8);barre(16.3,3.4,F,.8);barre(18.4,3.4,F,.8);
 const gauche=Math.atan2(-R[0],-R[1]),droite=Math.atan2(R[0],R[1]),hasard=rng(515);
 for(const[u,v,id,c,a]of[[.4,6.6,'raijin','#eef0f2',.1],[3.9,6.3,'fauve','#14161a',-.05],[8.2,6.2,'bison','#b81e22',.04],[12,6.4,'ampere','#eef0f2',-.03],[15.4,6.2,'ampere','#b3262b',.02]]){const p=P(u,v);K.garee(p[0],p[1],gauche+a,hasard,id,c);}
 for(const[u,id,c]of[[-5,'puce','#2f5f8f'],[2,'ampere','#c8ccd2'],[11,'puce','#23262d']]){const p=P(u,11.4);K.garee(p[0],p[1],droite,hasard,id,c);}
 /* ---------- terrasses : parasols, tables, stores de couleur ---------- */
 const haut=v=>v<-12.26?.215:.11,chaise=(u,v,ry)=>{const p=P(u,v);B.objet('chaise',p[0],p[1],{y:haut(v),ry});},table=(u,v)=>{const p=P(u,v);B.objet('table',p[0],p[1],{y:haut(v)});for(const[a,b]of[[-.65,.1],[.6,-.3],[.2,.65]])if(hasard()<.85){const q=P(u+a,v+b);chaise(u+a,v+b,Math.atan2(p[0]-q[0],p[1]-q[1]));}K.addBox(p[0]-.35,p[1]-.35,p[0]+.35,p[1]+.35,.8);};
 for(let u=24;u<64;u+=2.3){table(u,-14.3+(hasard()-.5)*.5);if(u%4.6<2.3)table(u+1,-15.6);}
 const toiles=['#e9b73c','#1f7f74','#b23a2c','#1f7f74','#e9b73c','#8c2a24'];
 for(let k=0;k<11;k++){const u=14+k*3,p=P(u,-16.45);if(k%3!==2)B.objet('store',p[0],p[1],{y:.05,ry:axeZ(R),c:'#d8c6a0',c2:toiles[(k/2|0)%6]});}
 const parasols=[];
 for(const[u,v]of[[29.8,8.5],[29.8,13.4],[30.2,18.5],[58,-14.8],[30,-14.4]]){parasols.push(P(u,v));if(u>29&&v>0){const q=P(u,v);B.objet('table',q[0],q[1],{y:.11});for(const s of[-.8,.8])chaise(u,v+s,axeZ(s>0?[-R[0],-R[1]]:R));K.addBox(q[0]-.4,q[1]-.4,q[0]+.4,q[1]+.4,.8);}}
 {const toile=new THREE.ConeGeometry(1.75,.6,8,1,true);toile.translate(0,2.55,0);const mat=new THREE.Vector3(),im=(g,m)=>{const i=new THREE.InstancedMesh(g,G.render.suivre(m),parasols.length),M=new THREE.Matrix4();parasols.forEach((p,k)=>i.setMatrixAt(k,M.makeTranslation(p[0],.1+G.carte.alt(p[0],p[1]),p[1])));i.castShadow=true;i.computeBoundingSphere();K.scene.add(i);};
  im(toile,new THREE.MeshStandardMaterial({color:'#f4ecd8',roughness:.9,side:THREE.DoubleSide,emissive:'#4a4438'}));const pied=new THREE.CylinderGeometry(.04,.04,2.8,6);pied.translate(0,1.4,0);im(pied,new THREE.MeshStandardMaterial({color:'#3a3f48',roughness:.5,metalness:.6}));}
 /* potelets au carrefour */
 for(let i=0;i<8;i++)for(const u of[22.2,32.3]){const p=P(u,3.9+i*1.5);if(i%2===0){B.objet('potelet',p[0],p[1],{y:.1});K.addBox(p[0]-.07,p[1]-.07,p[0]+.07,p[1]+.07,1);}}}
/* les passants de la vue de départ : ils vont et viennent sur les trottoirs, côté arcades et au-delà du carrefour */
const PASSANTS=[[9,-13.4,1],[9.8,-14.2,1],[14,-14.6,-1],[20,-13.3,-1],[20.6,-14.1,-1],[27,-13.5,1],[36,-15.2,1],[44,-13.4,-1],[52,-14.8,1],[38,1.1,-1],[39,2.1,-1],[55,1.6,1],[68,-13.6,-1],[17,14.6,-1]];
let gens=[];
function foule(g){if(Math.hypot(g.P.x-O[0],g.P.z-O[1])>90)return;gens=gens.filter(n=>g.peds.includes(n));if(gens.length)return;
 const n_=G.qualite.niveau==='low'?6:G.qualite.niveau==='mid'?9:PASSANTS.length;
 for(const[u,v,sens]of PASSANTS.slice(0,n_)){const p=P(u,v),n=g.addPed(p[0],p[1],{});n.state='defile';n.speed=.9+(u%3)*.18;n.defile=[v,sens,u-14,u+14];n.ang=Math.atan2(F[0]*sens,F[1]*sens);gens.push(n);}}
function defile(n){const d=n.defile||(n.defile=[uv(n.x,n.z)[1],1,uv(n.x,n.z)[0]-10,uv(n.x,n.z)[0]+10]),u=uv(n.x,n.z)[0];if(d[1]>0&&u>d[3]-1)d[1]=-1;else if(d[1]<0&&u<d[2]+1)d[1]=1;return P(u+d[1]*3,d[0]);}
return{dans,decoupe,poser,foule,defile,CAP:YAW,P,uv};})();
