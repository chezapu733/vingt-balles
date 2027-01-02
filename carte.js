/* La géométrie de la carte de Chambéry (données : assets/chambery.js) : grille du sol, graphe des rues,
   itinéraires, polygones de collision. Aucun rendu ici (voir ville.js). Unités : mètres, x vers l'est, z vers le sud. */
'use strict';
G.carte=(()=>{
const C=G.CARTE,SIZE=1600;
/* codes du sol (tuiles de la carte) */
const SOL={cour:1,route:2,trottoir:3,pieton:4,sentier:5,herbe:6,rail:7,eau:8};
/* classes de rue : 0 primaire … 4 desserte, 5 zone de rencontre, 6 piétonne, 7 sentier, 8 escalier */
const metres=a=>{const o=new Float32Array(a.length);for(let i=0;i<a.length;i++)o[i]=a[i]/10;return o;};

/* ---------- grille du sol, au mètre ---------- */
const grille=new Uint8Array(SIZE*SIZE).fill(SOL.cour);
/* remplissage par lignes (règle pair-impair : les trous restent vides) */
function remplir(anneaux,code,tab,n,ech){let z0=1e9,z1=-1e9;for(const r of anneaux)for(let i=1;i<r.length;i+=2){z0=Math.min(z0,r[i]);z1=Math.max(z1,r[i]);}
 const j0=Math.max(0,Math.ceil(z0/ech-.5)),j1=Math.min(n-1,Math.floor(z1/ech-.5));
 for(let j=j0;j<=j1;j++){const z=(j+.5)*ech,xs=[];for(const r of anneaux)for(let i=0,k=r.length-2;i<r.length;k=i,i+=2){const ax=r[k],az=r[k+1],bx=r[i],bz=r[i+1];if((az<=z&&bz>z)||(bz<=z&&az>z))xs.push(ax+(z-az)/(bz-az)*(bx-ax));}
  xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2){const i0=Math.max(0,Math.ceil(xs[k]/ech-.5)),i1=Math.min(n-1,Math.floor(xs[k+1]/ech-.5));if(i1>=i0)tab.fill(code,j*n+i0,j*n+i1+1);}}}
const tuiles=C.sols.map(lot=>lot.map(q=>({code:q[0],anneaux:q.slice(1).map(metres)})));
for(const lot of tuiles)for(const q of lot)if(q.code!==SOL.cour)remplir(q.anneaux,q.code,grille,SIZE,1);
const sol=(x,z)=>x<0||z<0||x>=SIZE||z>=SIZE?SOL.cour:grille[(z|0)*SIZE+(x|0)];

/* ---------- la butte du château des ducs de Savoie ---------- */
/* Le modèle d'altitude (30 m) efface la terrasse : on la relève à la main, d'après les murs de soutènement et les
   escaliers relevés sur OpenStreetMap. Plateau à 288,5 m, murs verticaux, trois accès : l'escalier de la place du
   Château (à pied), la rampe du jardin au nord-ouest et la montée par le sud (à pied et en voiture). */
const PLATEAU=18.5,
 TERRASSE=[[552,943],[568,944.5],[598,957],[607,972],[622,968],[632,974],[648.7,995.1],[680,1024.5],[677,1030.1],[679,1034.5],[683,1036.5],[677,1041],[671,1052],[671,1068],[655,1084],[600,1084],[566,1073],[538,1062],[522,1060],[524,1040],[524,1000],[529,990.3],[536,992.4]],
 /* accès : deux points en haut (sur le bord du plateau), puis les deux points en bas, dans le même ordre */
 ACCES=[{nom:'escalier',marches:true,h:[[677,1030.1],[679,1034.5]],b:[[689.1,1024.25],[691.1,1028.65]]},
  {nom:'jardin',h:[[529,990.3],[536,992.4]],b:[[545.5,942],[552,943]]},
  {nom:'sud',h:[[522,1060],[538,1062]],b:[[521,1075.5],[537,1076.5]]}];
/* les murs de soutènement (et garde-corps des accès) : bords du plateau et côtés des accès */
const MURS=[];
{const memes=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.1,haut_=(a,b)=>ACCES.some(q=>memes(q.h[0],a)&&memes(q.h[1],b)||memes(q.h[0],b)&&memes(q.h[1],a));
 TERRASSE.forEach((a,i)=>{const b=TERRASSE[(i+1)%TERRASSE.length];if(!haut_(a,b))MURS.push([a[0],a[1],b[0],b[1]]);});
 for(const q of ACCES)for(const k of[0,1]){const h=q.h[k],b=q.b[k];if(!TERRASSE.some((t,i)=>memes(t,h)&&memes(TERRASSE[(i+1)%TERRASSE.length],b)||memes(t,b)&&memes(TERRASSE[(i+1)%TERRASSE.length],h)))MURS.push([h[0],h[1],b[0],b[1]]);}}
/* le segment a-b passe-t-il à travers un mur ? */
const traverse=(ax,az,bx,bz)=>MURS.some(([cx,cz,dx,dz])=>{const d=(bx-ax)*(dz-cz)-(bz-az)*(dx-cx);if(Math.abs(d)<1e-9)return false;const t=((cx-ax)*(dz-cz)-(cz-az)*(dx-cx))/d,u=((cx-ax)*(bz-az)-(cz-az)*(bx-ax))/d;return t>=0&&t<=1&&u>=0&&u<=1;});

/* ---------- graphe des rues ---------- */
const nodes=[];for(let i=0;i<C.n.length;i+=2)nodes.push({x:C.n[i]/10,z:C.n[i+1]/10});
const aretes=C.e.map(([a,b,c,w,s])=>({a,b,c,w:w/10,sens:s,l:Math.hypot(nodes[a].x-nodes[b].x,nodes[a].z-nodes[b].z)}));
const adj=nodes.map(()=>[]),adjT=nodes.map(()=>[]),adjP=nodes.map(()=>[]),par=new Map();
const cle=(a,b)=>a<b?a*65536+b:b*65536+a;
const lier=(t,a,b)=>{if(!t[a].includes(b))t[a].push(b);};
for(const e of aretes){const{a,b,c}=e;if(!par.has(cle(a,b))||par.get(cle(a,b)).c>c)par.set(cle(a,b),e);
 lier(adjP,a,b);lier(adjP,b,a);
 if(c<=6){lier(adj,a,b);lier(adj,b,a);}
 /* circulation : ni les dessertes ni les rues piétonnes ; les ronds-points à sens unique */
 if(c<=3||c===5){lier(adjT,a,b);if(!e.sens)lier(adjT,b,a);}}
const arete=(a,b)=>par.get(cle(a,b));
/* les rues et sentiers de la carte ne passent pas à travers les murs de la butte (passants, itinéraires, circulation) */
for(const e of aretes)if(traverse(nodes[e.a].x,nodes[e.a].z,nodes[e.b].x,nodes[e.b].z)){e.coupe=true;for(const t of[adj,adjP,adjT])for(const[a,b]of[[e.a,e.b],[e.b,e.a]]){const i=t[a].indexOf(b);if(i>=0)t[a].splice(i,1);}}
/* la plus grande composante d'un graphe */
function composante(t){const vu=new Uint8Array(nodes.length);let best=[];for(let s=0;s<nodes.length;s++){if(vu[s]||!t[s].length)continue;const c=[s];vu[s]=1;for(let i=0;i<c.length;i++)for(const v of t[c[i]])if(!vu[v]){vu[v]=1;c.push(v);}if(c.length>best.length)best=c;}return new Set(best);}
const principale=composante(adj);
/* circulation : on retire les culs-de-sac à sens unique, où une voiture resterait sans issue */
const trafic=(()=>{const und=nodes.map(()=>[]);adjT.forEach((l,a)=>l.forEach(b=>{lier(und,a,b);lier(und,b,a);}));return[...composante(und)].filter(n=>adjT[n].length&&principale.has(n));})();

/* arêtes rangées par case, pour trouver la rue la plus proche */
const CASE=40,cases=new Map();
for(const e of aretes){const A=nodes[e.a],B=nodes[e.b];for(let i=Math.floor(Math.min(A.x,B.x)/CASE);i<=Math.floor(Math.max(A.x,B.x)/CASE);i++)for(let j=Math.floor(Math.min(A.z,B.z)/CASE);j<=Math.floor(Math.max(A.z,B.z)/CASE);j++){const k=i*1000+j;let l=cases.get(k);if(!l)cases.set(k,l=[]);l.push(e);}}
/* point du réseau le plus proche : {x,z,e,t,d,ang}. filtre(e) choisit les rues (par défaut : carrossables) */
const carrossable=e=>e.c<=6&&principale.has(e.a);
function proche(x,z,filtre){const f=filtre||carrossable,ci=Math.floor(x/CASE),cj=Math.floor(z/CASE);let best=null,bd=1e18;
 for(let r=0;r<45;r++){for(let i=ci-r;i<=ci+r;i++)for(let j=cj-r;j<=cj+r;j++){if(Math.max(Math.abs(i-ci),Math.abs(j-cj))!==r)continue;const l=cases.get(i*1000+j);if(!l)continue;
    for(const e of l){if(e.coupe||!f(e))continue;const A=nodes[e.a],B=nodes[e.b],dx=B.x-A.x,dz=B.z-A.z,t=clamp(((x-A.x)*dx+(z-A.z)*dz)/(dx*dx+dz*dz||1),0,1),px=A.x+dx*t,pz=A.z+dz*t,d=(x-px)**2+(z-pz)**2;if(d<bd){bd=d;best={x:px,z:pz,e,t,ang:Math.atan2(dx,dz)};}}}
  if(best&&bd<=(r*CASE)**2)break;}
 if(best)best.d=Math.sqrt(bd);return best;}
function nearestNode(x,z){const p=proche(x,z);return p?(p.t<.5?p.e.a:p.e.b):0;}

/* itinéraire : A* sur les rues, avec un tas binaire ; renvoie les points à suivre, destination comprise */
const D=new Float64Array(nodes.length),F=new Int32Array(nodes.length),vu=new Uint8Array(nodes.length);
function route(ax,az,bx,bz){const fin={x:bx,z:bz},P=proche(ax,az),Q=proche(bx,bz);if(!P||!Q||P.e===Q.e)return[fin];
 D.fill(Infinity);vu.fill(0);const tas=[],pousser=(n,h)=>{let i=tas.length;tas.push(null);while(i>0){const p=(i-1)>>1;if(tas[p][1]<=h)break;tas[i]=tas[p];i=p;}tas[i]=[n,h];},
  tirer=()=>{const t=tas[0],d=tas.pop();if(tas.length){let i=0;for(;;){let c=i*2+1;if(c>=tas.length)break;if(c+1<tas.length&&tas[c+1][1]<tas[c][1])c++;if(tas[c][1]>=d[1])break;tas[i]=tas[c];i=c;}tas[i]=d;}return t[0];};
 const h=n=>Math.hypot(nodes[n].x-bx,nodes[n].z-bz);
 for(const n of[P.e.a,P.e.b]){D[n]=Math.hypot(nodes[n].x-P.x,nodes[n].z-P.z);F[n]=-1;pousser(n,D[n]+h(n));}
 let but=-1;while(tas.length){const u=tirer();if(vu[u])continue;vu[u]=1;if(u===Q.e.a||u===Q.e.b){but=u;break;}
  for(const v of adj[u]){const e=arete(u,v),d=D[u]+e.l*(e.c===6?1.3:e.c===4?1.2:1);if(d<D[v]){D[v]=d;F[v]=u;pousser(v,d+h(v));}}}
 if(but<0)return[fin];const out=[fin,{x:Q.x,z:Q.z}];for(let n=but;n>=0;n=F[n])out.push(nodes[n]);out.reverse();
 /* départ au milieu d'une rue : inutile de revenir au carrefour précédent */
 if(out.length>2&&(F[out.length-1],true)){const a=out[0],b=out[1];if((a===nodes[P.e.a]&&b===nodes[P.e.b])||(a===nodes[P.e.b]&&b===nodes[P.e.a]))out.shift();}
 return out;}

/* ---------- polygones ---------- */
function dansPoly(anneaux,x,z){let in_=false;for(const r of anneaux)for(let i=0,k=r.length-2;i<r.length;k=i,i+=2){const az=r[k+1],bz=r[i+1];if((az>z)!==(bz>z)&&x<r[k]+(z-az)/(bz-az)*(r[i]-r[k]))in_=!in_;}return in_;}
/* point du contour le plus proche */
function bord(anneaux,x,z){let bx=0,bz=0,bd=1e18;for(const r of anneaux)for(let i=0,k=r.length-2;i<r.length;k=i,i+=2){const ax=r[k],az=r[k+1],dx=r[i]-ax,dz=r[i+1]-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1),px=ax+dx*t,pz=az+dz*t,d=(x-px)**2+(z-pz)**2;if(d<bd){bd=d;bx=px;bz=pz;}}
 return{x:bx,z:bz,d:Math.sqrt(bd)};}

/* ---------- quartiers ---------- */
function district(x,z){if(x>520&&x<1240&&z>640&&z<1160)return'centre';if(z>1290||(x>950&&x<1230&&z<520))return'forest';if(x<640&&z<660)return'verney';if(x>640&&x<950&&z<520)return'gare';return x<640?'quartier':'mixte';}
const DNAME={centre:'Chambéry',forest:'Les coteaux',verney:'Le Verney',gare:'Quartier de la gare',quartier:'Faubourg Maché',mixte:'Les quais',beach:'Les coteaux',port:'Les quais',indus:'Les quais',neon:'Centre ancien'};

/* ---------- relief ---------- */
/* Terrain en facettes sur une grille de 10 m (deux triangles par maille) : alt(x,z) est l'unique altitude du jeu,
   et les sols sont découpés selon les mêmes facettes, donc posés exactement dessus. Les hauteurs du jeu (y) sont
   comptées depuis ce terrain. */
const RL=G.RELIEF,PAS=RL?RL.pas:10,NG=RL?RL.n:161,hauteurs=new Float32Array(NG*NG);
if(RL){const M=RL.alpha.length>>1,v=new Int32Array(NG*NG);v[0]=RL.h0;for(let k=1;k<NG*NG;k++)v[k]=v[k%NG?k-1:k-NG]+RL.alpha.indexOf(RL.d[k-1])-M;for(let k=0;k<NG*NG;k++)hauteurs[k]=v[k]/10;}
/* là où le terrain est presque plan, des facettes de 20 ou 40 m (à 12 cm près) : bien moins de triangles au sol */
const NC=NG-1,taille=new Uint8Array(NC*NC).fill(1);
{const pris=new Uint8Array(NG*NG),H=hauteurs;for(const s of[4,2])for(let J=0;J+s<=NC;J+=s)for(let I=0;I+s<=NC;I+=s){if(taille[J*NC+I]>1)continue;
  const a=H[J*NG+I],b=H[J*NG+I+s],c=H[(J+s)*NG+I],d=H[(J+s)*NG+I+s],plan=[];let ok=true;
  for(let j=0;ok&&j<=s;j++)for(let i=0;i<=s;i++){const u=i/s,v=j/s,k=(J+j)*NG+I+i,h=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);if(Math.abs(H[k]-h)>(pris[k]?.002:.12)){ok=false;break;}plan.push(k,h);}
  if(!ok)continue;for(let n=0;n<plan.length;n+=2){H[plan[n]]=plan[n+1];pris[plan[n]]=1;}
  for(let j=0;j<s;j++)for(let i=0;i<s;i++)taille[(J+j)*NC+I+i]=s;}}
function terrain(x,z){const a=clamp(x/PAS,0,NG-1.0001),b=clamp(z/PAS,0,NG-1.0001),i=a|0,j=b|0,u=a-i,v=b-j,k=j*NG+i,H=hauteurs;
 return u+v<=1?H[k]+(H[k+1]-H[k])*u+(H[k+NG]-H[k])*v:H[k+NG+1]+(H[k+NG]-H[k+NG+1])*(1-u)+(H[k+1]-H[k+NG+1])*(1-v);}

/* morceaux convexes du relevé (sens direct) ; zone 1 : plateau, 2 et plus : accès */
const MORCEAUX=[];
{const morceau=(P,zone)=>{let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-b[0]*a[1];}if(s<0)P=P.slice().reverse();
  MORCEAUX.push({P,zone,x0:Math.min(...P.map(p=>p[0])),x1:Math.max(...P.map(p=>p[0])),z0:Math.min(...P.map(p=>p[1])),z1:Math.max(...P.map(p=>p[1]))});};
 for(const t of THREE.ShapeUtils.triangulateShape(TERRASSE.map(p=>new THREE.Vector2(p[0],p[1])),[]))morceau(t.map(i=>TERRASSE[i]),1);
 ACCES.forEach((q,k)=>{const[a,b]=q.h,[c,d]=q.b,mh=[(a[0]+b[0])/2,(a[1]+b[1])/2],mb=[(c[0]+d[0])/2,(c[1]+d[1])/2],dx=mh[0]-mb[0],dz=mh[1]-mb[1],l=dx*dx+dz*dz;
  q.t=(x,z)=>clamp(((x-mb[0])*dx+(z-mb[1])*dz)/l,0,1);morceau([a,b,d,c],k+2);});}
const ZONE={x0:Math.min(...MORCEAUX.map(m=>m.x0)),x1:Math.max(...MORCEAUX.map(m=>m.x1)),z0:Math.min(...MORCEAUX.map(m=>m.z0)),z1:Math.max(...MORCEAUX.map(m=>m.z1))};
const dansM=(m,x,z)=>{const P=m.P;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];if((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0])<-1e-7)return false;}return true;};
function zoneDe(x,z){if(x<ZONE.x0||x>ZONE.x1||z<ZONE.z0||z>ZONE.z1)return 0;for(const m of MORCEAUX)if(x>=m.x0&&x<=m.x1&&z>=m.z0&&z<=m.z1&&dansM(m,x,z))return m.zone;return 0;}
/* pendant le découpage des sols, la zone du morceau vaut aussi pour les sommets posés sur son bord */
let zone=null;
function alt(x,z){const h=terrain(x,z),q=zone===null?zoneDe(x,z):zone;if(!q)return h;return q===1?PLATEAU:h+(PLATEAU-h)*ACCES[q-2].t(x,z);}
/* normale lissée du terrain, sans enjamber les murs */
function normale(x,z){const e=4,avant=zone;if(zone===null)zone=zoneDe(x,z);const gx=(alt(x+e,z)-alt(x-e,z))/(2*e),gz=(alt(x,z+e)-alt(x,z-e))/(2*e),l=Math.hypot(gx,1,gz);zone=avant;return[-gx/l,1/l,-gz/l];}
/* coupe un triangle selon les morceaux du relevé ; f(a,b,c) est appelé avec la zone de chaque bout */
const demi=(P,a,b,s)=>{const o=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],u=((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))*s,v=((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))*s;
  if(u>=0)o.push(p);if((u<0)!==(v<0)){const t=u/(u-v);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}}return o;};
const aire=P=>{let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-b[0]*a[1];}return Math.abs(s)/2;};
function relever(tri,f){let reste=[tri];
 const donner=(P,q)=>{if(q>1&&ACCES[q-2].marches)return;/* l'escalier est fait de marches (ville.js) */
  const avant=zone;zone=q;for(let i=1;i+1<P.length;i++){const A=P[0],B=P[i],C_=P[i+1];if(Math.abs((B[0]-A[0])*(C_[1]-A[1])-(B[1]-A[1])*(C_[0]-A[0]))>.002)f(A,B,C_);}zone=avant;};
 const xs=tri.map(p=>p[0]),zs=tri.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
 for(const m of MORCEAUX){if(m.x0>=x1||m.x1<=x0||m.z0>=z1||m.z1<=z0)continue;const suite=[];
  for(let P of reste){let dedans=P;const dehors=[];for(let i=0;i<m.P.length&&dedans.length>2;i++){const a=m.P[i],b=m.P[(i+1)%m.P.length],o=demi(dedans,a,b,-1);if(o.length>2&&aire(o)>.001)dehors.push(o);dedans=demi(dedans,a,b,1);}
   if(dedans.length>2&&aire(dedans)>.001){donner(dedans,m.zone);suite.push(...dehors);}else suite.push(P);}
  reste=suite;}
 for(const P of reste)donner(P,0);}
/* pendant qu'on bâtit une maison, tout est posé à l'altitude de son plancher ; sinon on épouse le terrain */
let fixe=null;
const dy=(x,z)=>fixe===null?alt(x,z):fixe;
function poser(y,f){const avant=fixe;fixe=y;try{return f();}finally{fixe=avant;}}
/* découpe le triangle (a,b,c : [x,z]) selon les facettes du terrain ; f reçoit chaque morceau, même sens */
function decouper(a,b,c,f){const x0=Math.min(a[0],b[0],c[0]),x1=Math.max(a[0],b[0],c[0]),z0=Math.min(a[1],b[1],c[1]),z1=Math.max(a[1],b[1],c[1]);
 const coupe=(P,k,l,s)=>{const o=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],u=((k===2?p[0]+p[1]:p[k])-l)*s,v=((k===2?q[0]+q[1]:q[k])-l)*s;if(u>=0)o.push(p);if((u<0)!==(v<0)){const t=u/(u-v);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}}return o;};
 const donner=P=>{for(let i=1;i+1<P.length;i++){const A=P[0],B=P[i],C_=P[i+1];if(Math.abs((B[0]-A[0])*(C_[1]-A[1])-(B[1]-A[1])*(C_[0]-A[0]))>.002){
   if(x1<ZONE.x0||x0>ZONE.x1||z1<ZONE.z0||z0>ZONE.z1)f(A,B,C_);else relever([A,B,C_],f);}}};
 const maille=(i,j,s)=>{const m=coupe(coupe(coupe(coupe([a,b,c],0,i*PAS,1),0,(i+s)*PAS,-1),1,j*PAS,1),1,(j+s)*PAS,-1);if(m.length<3)return;donner(coupe(m,2,(i+j+s)*PAS,1));donner(coupe(m,2,(i+j+s)*PAS,-1));};
 const bloc=(i,j,s)=>{if(i*PAS>=x1||(i+s)*PAS<=x0||j*PAS>=z1||(j+s)*PAS<=z0)return;
  if(s===1||i>=0&&j>=0&&i<NC&&j<NC&&taille[j*NC+i]===s){maille(i,j,s);return;}const h=s/2;bloc(i,j,h);bloc(i+h,j,h);bloc(i,j+h,h);bloc(i+h,j+h,h);};
 for(let i=Math.floor(x0/PAS/4)*4;i*PAS<x1;i+=4)for(let j=Math.floor(z0/PAS/4)*4;j*PAS<z1;j+=4)bloc(i,j,4);}
Object.assign(C,{alt,normale,dy,poser,decouper,relief:{pas:PAS,n:NG,h:hauteurs},get fixe(){return fixe;}});

/* rues autour d'un point, carrossables */
const PT=C.pts;
return{alt,normale,dy,poser,decouper,terrain,zoneDe,MURS,ACCES,PLATEAU,get fixe(){return fixe;},C,SIZE,SOL,grille,sol,remplir,tuiles,nodes,aretes,arete,adj,adjT,adjP,principale,trafic,proche,nearestNode,route,dansPoly,bord,district,DNAME,metres,PT};
})();
