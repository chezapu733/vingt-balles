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
    for(const e of l){if(!f(e))continue;const A=nodes[e.a],B=nodes[e.b],dx=B.x-A.x,dz=B.z-A.z,t=clamp(((x-A.x)*dx+(z-A.z)*dz)/(dx*dx+dz*dz||1),0,1),px=A.x+dx*t,pz=A.z+dz*t,d=(x-px)**2+(z-pz)**2;if(d<bd){bd=d;best={x:px,z:pz,e,t,ang:Math.atan2(dx,dz)};}}}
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
const DNAME={centre:'Centre ancien',forest:'Les coteaux',verney:'Le Verney',gare:'Quartier de la gare',quartier:'Faubourg Maché',mixte:'Les quais',beach:'Les coteaux',port:'Les quais',indus:'Les quais',neon:'Centre ancien'};

/* rues autour d'un point, carrossables */
const PT=C.pts;
return{C,SIZE,SOL,grille,sol,remplir,tuiles,nodes,aretes,arete,adj,adjT,adjP,principale,trafic,proche,nearestNode,route,dansPoly,bord,district,DNAME,metres,PT};
})();
