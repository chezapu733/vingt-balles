/* Mouvement procédural des personnages, à partir du squelette seulement (le modèle n'est pas touché) :
   - hauteur réelle du sol (chaussée, trottoir, bordure) ;
   - IK à deux segments des jambes : pieds posés sans glisser, bassin ajusté ;
   - franchissement des obstacles (saut enjambé, passement avec les mains, escalade) ;
   - ragdoll léger (verlet) puis relevé.
   Les calculs ne tournent que près du joueur. */
'use strict';
G.mouv=(()=>{
const T=THREE,W=()=>G.world,CA=()=>G.carte,GM=()=>G.game;
const alt=(x,z)=>CA().alt?CA().alt(x,z):0;
const doux=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
const CHEVILLE=.085;

/* ---------- le sol : hauteur de la surface au-dessus du terrain ---------- */
const HSOL=[0,.03,.02,.09,.06,.055,.05,.035,0],BORD=.14,LARG=.22,CB=8,bords=new Map();
let prets=false;
/* les bordures de la carte : mêmes segments que ville.js (côté chaussée, contre un trottoir) */
function indexer(){prets=true;const C=CA(),S=C.SOL||{route:2,trottoir:3,pieton:4};
 for(const lot of C.tuiles)for(const q of lot){if(q.code!==2)continue;for(const r of q.anneaux)for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,px=r[i],pz=r[i+1],qx=r[j],qz=r[j+1],l=Math.hypot(qx-px,qz-pz);if(l<=.15)continue;
   const ax=qx,az=qz,bx=px,bz=pz,nx=(qz-pz)/l,nz=-(qx-px)/l;
   if((Math.abs(ax-bx)<.05&&Math.abs(ax/200-Math.round(ax/200))<.001)||(Math.abs(az-bz)<.05&&Math.abs(az/200-Math.round(az/200))<.001))continue;
   const mx=(ax+bx)/2,mz=(az+bz)/2,d=C.sol(mx+nx*.8,mz+nz*.8);if(d!==3&&d!==4)continue;
   const s={ax,az,dx:bx-ax,dz:bz-az,l2:l*l,nx,nz,h:HSOL[d]};
   for(let a=Math.floor((Math.min(ax,bx)-1)/CB);a<=Math.floor((Math.max(ax,bx)+1)/CB);a++)for(let b=Math.floor((Math.min(az,bz)-1)/CB);b<=Math.floor((Math.max(az,bz)+1)/CB);b++){const k=a*1000+b;let L=bords.get(k);if(!L)bords.set(k,L=[]);L.push(s);}}}}
/* dans la rue de départ (rue.js) : le trottoir de gauche est surélevé derrière une vraie bordure */
const HRUE=.22;
function solRue(x,z){const[u,v]=G.rue.uv(x,z);if(v<=-12.26&&v>-20)return HRUE;if(v>-12.26&&v<-.86)return .098;if(v>=-.86&&v<2.9)return u<22.5||u>32?.11:.099;if(v>=2.9&&v<13.5)return .1;if(v>=13.5&&v<15.6)return .112;return .085;}
function sol(x,z){if(G.rue&&G.rue.dans(x,z))return solRue(x,z);if(!prets)indexer();
 const C=CA(),code=C.sol(x,z);let h=HSOL[code]||0;const L=bords.get(Math.floor(x/CB)*1000+Math.floor(z/CB));
 if(L){let bd=.75*.75,best=null,bs=0;for(const s of L){const t=clamp(((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.l2,0,1),ex=x-s.ax-s.dx*t,ez=z-s.az-s.dz*t,d=ex*ex+ez*ez;if(d<bd){bd=d;best=s;bs=ex*s.nx+ez*s.nz;}}
  if(best){if(bs<0)h=HSOL[2];else if(bs<=LARG)h=BORD;else h=best.h;}}
 return h;}

/* ---------- IK à deux segments ----------
   haut : os articulé en x et z (cuisse, bras) ; bas : charnière en x (genou, coude).
   seg1 et seg2 : [y,z] des segments au repos ; (x,y,z) : cible vue de l'articulation, dans le repère du parent. */
function ik(haut,bas,seg1,seg2,x,y,z,signe,k01){const a=Math.hypot(seg1[0],seg1[1]),b=Math.hypot(seg2[0],seg2[1]),l=Math.hypot(x,y,z)||1e-4,d=clamp(l,Math.abs(a-b)+.01,(a+b)*.999),f=d/l;x*=f;y*=f;z*=f;
 const pli=Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1)),k=wrap(signe*pli-(Math.atan2(seg2[1],seg2[0])-Math.atan2(seg1[1],seg1[0]))),c=Math.cos(k),s=Math.sin(k),
  ey=seg1[0]+seg2[0]*c-seg2[1]*s,ez=seg1[1]+seg2[0]*s+seg2[1]*c,rz=Math.asin(clamp(-x/(ey||-1e-4),-.95,.95)),rx=wrap(Math.atan2(z,y)-Math.atan2(ez,ey*Math.cos(rz))),w=k01===undefined?1:k01;
 haut.rotation.set(haut.rotation.x+wrap(rx-haut.rotation.x)*w,haut.rotation.y*(1-w),haut.rotation.z+wrap(rz-haut.rotation.z)*w);
 bas.rotation.set(bas.rotation.x+wrap(k-bas.rotation.x)*w,bas.rotation.y*(1-w),bas.rotation.z*(1-w));
 return rx+k;}

/* ---------- squelette d'un personnage (lu sur les os) ---------- */
const chars=new Set();
function os(ch){if(ch.sq)return ch.sq;const body=ch.body,head=ch.head,aL=ch.armL,aR=ch.armR,lL=ch.legL,lR=ch.legR,fL=aL.children[0],fR=aR.children[0],sL=lL.children[0],sR=lR.children[0];
 const wr=[ch.gun.position.y-.267,ch.gun.position.z];
 const jambe=(h,s)=>{const ky=h.position.y+s.position.y;return{haut:h,bas:s,pied:s.children[0],s1:[s.position.y,s.position.z],s2:[CHEVILLE-ky,-s.position.z],long:Math.hypot(s.position.y,s.position.z)+Math.hypot(CHEVILLE-ky,s.position.z),cote:Math.sign(h.position.x)||1};};
 const bras=(h,f)=>({haut:h,bas:f,s1:[f.position.y,f.position.z],s2:wr,cote:Math.sign(h.position.x)||1});
 return ch.sq={body,head,jambes:[jambe(lL,sL),jambe(lR,sR)],bras:[bras(aL,fL),bras(aR,fR)],tous:[body,head,aL,fL,aR,fR,lL,sL,lR,sR,ch.chest],hx:Math.abs(lL.position.x),hy:lL.position.y};}
/* position du personnage dans le monde (y : hauteur de jeu, sans le relief) */
const POSE={x:0,y:0,z:0,a:0};
function pose(ch){const g=ch.group,p=g.parent;if(!p)return null;
 if(p===scene()){POSE.x=g.position.x;POSE.y=g.position.y;POSE.z=g.position.z;POSE.a=g.rotation.y;return POSE;}
 if(p.parent!==scene()||!p.userData.joueur)return null;
 POSE.x=p.position.x+g.position.x;POSE.y=p.position.y+g.position.y;POSE.z=p.position.z+g.position.z;POSE.a=p.rotation.y+g.rotation.y;return POSE;}
let SC=null;const scene=()=>SC||(SC=GM().scene);
const V=new T.Vector3(),V2=new T.Vector3(),MI=new T.Matrix4(),Q=new T.Quaternion(),Q2=new T.Quaternion();
/* monde -> repère du groupe (hauteurs absolues, relief compris) */
function local(o,P,x,y,z){const c=Math.cos(P.a),s=Math.sin(P.a),dx=x-P.x,dz=z-P.z;return o.set(dx*c-dz*s,y+alt(x,z)-P.y-alt(P.x,P.z),dx*s+dz*c);}

/* ---------- marcher, courir, rester debout : les pieds posés ---------- */
const DEBOUT=new Set(['idle','walk','run','panic','talk','call','shop','hips','phone','radio','film','cross','wave','aim','handsup']);
const solDe=(x,z,y)=>W().ground(x,z,y+.12,.04);
/* Cycle de marche et de course réglé sur la vitesse réelle : à l'appui le pied recule exactement à la vitesse du sol
   (il ne glisse pas), talon puis pointe grâce à la cheville ; en l'air il passe en arc. Le bassin monte et descend peu. */
function pieds(ch,P,dt){const sq=os(ch),b=sq.body;let m=ch.marche;
 if(!m||dist(m.x,m.z,P.x,P.z)>1.5||Math.abs(m.y-P.y)>1)m=ch.marche={x:P.x,z:P.z,y:P.y,v:0,ph:0,k:0,w:0,base:null,g:[null,null],tw:0};
 if(dt>0){m.v=lerp(m.v,Math.min(9,dist(m.x,m.z,P.x,P.z)/dt),Math.min(1,dt*10));}m.x=P.x;m.z=P.z;m.y=P.y;
 const v=m.v,actif=(!ch.act||ch.act.souple)&&DEBOUT.has(ch.etat)&&!(ch.guard>0&&v<.3);m.w=clamp(m.w+(actif?dt*8:-dt*10),0,1);
 const bouge=v>.3;m.k=clamp(m.k+(bouge?dt*6:-dt*6),0,1);const k=doux(m.k);
 const r=doux((v-2)/1.4),S=lerp(clamp(.36+.2*v,.36,.72),clamp(.5+.065*v,.66,.93),r),beta=lerp(.6,.32,r),T=clamp(S/(Math.max(v,.8)*beta),.34,1.1);
 if(bouge)m.ph=(m.ph+dt/T)%1;else if(m.k<=0)m.ph=0;
 const c=Math.cos(P.a),s=Math.sin(P.a),pied=[];
 for(let i=0;i<2;i++){const p=(m.ph+i*.5)%1,cote=sq.jambes[i].cote;let f,h=0,tang=0;const bout=lerp(.09,.15,r),pointe=lerp(.55,.8,r),talon=-lerp(.3,.08,r);
  if(p<beta){const u=p/beta;f=S*(.42-u);
   if(u<.15){tang=talon*(1-u/.15);h=.018*(1-u/.15);}
   if(u>.55){const q=(u-.55)/.45;tang=pointe*q*q;}if(u>.6){const q=(u-.6)/.4;h=bout*q*q;}}
  else{const u=(p-beta)/(1-beta);f=S*(-.58+doux(u))-Math.sin(Math.PI*u)*(1-u)*r*.2;
   h=bout*(1-u)*(1-u)+Math.sin(Math.PI*u)*lerp(.085,.3,r)+(u>.8?(u-.8)/.2*.018:0);
   tang=u<.5?lerp(pointe,r*.5,u*2):lerp(r*.5,talon,(u-.5)*2);}
  f*=k;h*=k;tang*=k;const l=cote*(sq.hx*b.scale.x+.012)*lerp(1,.78,r*k),x=P.x+s*f+c*l,z=P.z+c*f-s*l,g=solDe(x,z,P.y);
  m.g[i]=m.g[i]===null?g:lerp(m.g[i],g,Math.min(1,dt*22));
  pied.push({x,z,g:m.g[i],y:m.g[i]+CHEVILLE*b.scale.y+h,tang,appui:p<beta||!bouge});}
 ch.phase=bouge&&actif?m.ph*6.2832-Math.PI/2:undefined;/* les bras suivent la même cadence */
 /* le bassin : suit le sol sans à-coups, avec le balancement du pas, et ne dépasse jamais la portée des jambes à l'appui */
 const sol0=k>.5?solDe(P.x,P.z,P.y):Math.min(pied[0].g,pied[1].g);m.base=m.base===null?sol0:lerp(m.base,sol0,Math.min(1,dt*14));
 const c4=Math.cos(12.566*(m.ph-beta/2));let cible=m.base+lerp(-.006,lerp(-.03+.016*c4,-.062-.028*c4,r),k);
 if(P.y>solDe(P.x,P.z,P.y)+.3)m.w=0;
 b.updateMatrix();
 for(let i=0;i<2;i++){const f=pied[i],j=sq.jambes[i];if(!f.appui)continue;V2.copy(j.haut.position).multiply(b.scale).applyQuaternion(b.quaternion);local(V,P,f.x,f.y,f.z);
  const h=Math.hypot(V.x-V2.x-b.position.x,V.z-V2.z-b.position.z),R=j.long*b.scale.y*.996,max=P.y+V.y+Math.sqrt(Math.max(R*R*.6,R*R-h*h))-V2.y;if(max<cible)cible=max;}
 if(ch.act&&ch.act.name==='landRun')cible-=Math.sin(Math.PI*clamp(ch.act.t/ch.act.dur,0,1))*.11;
 m.by=m.by===undefined?cible:lerp(m.by,cible,Math.min(1,dt*30));
 if(m.w<=0)return;const w=m.w;
 /* transfert du poids et léger mouvement des hanches */
 const c0=sq.jambes[0].cote,tw=-c0*Math.cos(6.2832*m.ph)*lerp(.06,.09,r)*k;
 b.position.y=lerp(b.position.y,m.by-P.y,w);b.position.z=lerp(b.position.z,0,w);b.position.x=lerp(b.position.x,c0*Math.sin(6.2832*m.ph)*.016*(1-r)*k,w);
 b.rotation.y=lerp(b.rotation.y,tw,w);sq.head.rotation.y-=(tw-m.tw)*w;m.tw=tw;
 for(let i=0;i<2;i++){const f=pied[i];cheville(sq,sq.jambes[i],P,f.x,f.y,f.z,f.tang,w);}}
/* jambe jusqu'à la cheville, puis le pied orienté par rapport au sol */
function cheville(sq,j,P,x,y,z,tang,w){const b=sq.body;b.updateMatrix();MI.copy(b.matrix).invert();local(V,P,x,y,z).applyMatrix4(MI).sub(j.haut.position);
 ik(j.haut,j.bas,j.s1,j.s2,V.x,V.y,V.z,1,w);const a=b.rotation.x+j.haut.rotation.x+j.bas.rotation.x;
 j.pied.rotation.set(lerp(j.pied.rotation.x,tang-a,w),0,lerp(j.pied.rotation.z,-j.haut.rotation.z-b.rotation.z,w));}

/* ---------- franchir ---------- */
/* que trouve-t-on devant ? (distance d'entrée, de sortie, hauteur au-dessus des pieds ; faces précisées au centimètre) */
function devant(P){const w=W(),fx=Math.sin(P.ang),fz=Math.cos(P.ang);let d0=0,d1=0,h=0;
 const haut=d=>{const x=P.x+fx*d,z=P.z+fz*d;let t=0;for(const b of w.near(x,z,.5)){const q=w.haut(b,x,z);if(q>P.y+.22&&w.bas(b,x,z)<P.y+1&&w.dedans(b,x,z,.03))t=Math.max(t,q-P.y);}return t;};
 for(let d=.2;d<4;d+=.08){const t=haut(d);
  if(t){if(!d0){if(d>1.35)break;d0=d;}h=Math.max(h,t);d1=d+.08;if(d1-d0>1.4)break;}else if(d0)break;}
 if(!d0)return null;
 const face=(a,b)=>{for(let n=0;n<5;n++){const m=(a+b)/2;if(!haut(m)===!haut(a))a=m;else b=m;}return(a+b)/2;};
 return{d0,d1,h,fx,fz,f:face(Math.max(0,d0-.08),d0),b:d1-d0<=1.4?face(d1-.08,d1):d1};}
let cote=1,nk=0;
function franchir(P){const o=devant(P);if(!o||o.h>3.6)return null;const w=W(),{d0,d1,h,fx,fz,f,b}=o,top=P.y+h,mince=d1-d0<=1.25;
 const pt=d=>[P.x+fx*d,P.z+fz*d],libre=(d,y,m)=>{const[x,z]=pt(d);return w.libre(x,z,m,y);};
 const faire=(mv,D,y1,passe)=>{cote=-cote;const k={mv,n:++nk,t:0,u:0,d:0,x:P.x,z:P.z,y:P.y,fx,fz,d0,d1,f,b,h,D,y1,passe,s:cote,elan:P.speed||0};
  G.franchir.preparer(k,os(GM().me).hy*os(GM().me).body.scale.y);G.audio.play('jump');return k;};
 if(mince&&h<=2.6){/* jusqu'à l'autre côté : rien de plus haut sur le trajet, réception libre et au sec */
  const D=d1+.55,[x,z]=pt(D),y1=w.ground(x,z,top-.6);
  let ok=libre(D,y1,.3)&&!w.isWater(x,z)&&y1<top-.15&&P.y-y1<2.5;/* pas de saut dans le vide (murs de la butte) */for(let d=0;ok&&d<=D;d+=.2)ok=libre(d,top,.18);
  if(ok)return faire(h<=.7?'saut':h<=1.35?'passe':'escalade',D,y1,true);}
 if(h>1.15){const d=d0+.42,[x,z]=pt(d);if(!libre(d,top,.2)||w.ground(x,z,top+.1)<top-.1)return null;/* il faut de quoi se tenir dessus */return faire('escalade',d,top,false);}
 return null;}
/* avance le franchissement : place le joueur ; les os sont calés ensuite (apres) */
function avancer(P,ch,dt){const k=P.climb;k.t+=dt;const u=clamp(k.t/k.dur,0,1),q=G.franchir.base(k);
 P.x=k.x+k.fx*q.d;P.z=k.z+k.fz*q.d;P.y=k.y+q.y;P.vy=0;P.speed=k.D/k.dur;P.ang=Math.atan2(k.fx,k.fz);k.d=q.d;k.u=u;
 ch.anim(dt,'idle',0);/* pose de fond ; les os sont calés ensuite par caler() */
 if(u>=1){lacher(ch);P.climb=null;P.y=k.passe?k.y1:k.y+k.h;G.audio.play(k.passe&&k.y+k.h-k.y1>.8?'land':'step');}}
/* le franchissement d'un autre joueur : rejoué ici à partir de ce qu'il en envoie (quelques nombres) */
const MV=['saut','passe','escalade'];
const envoi=k=>k&&k.mv?[k.n,MV.indexOf(k.mv),...[k.t,k.x,k.y,k.z,k.fx,k.fz,k.h,k.f,k.b,k.D,k.y1].map(v=>+v.toFixed(3)),k.passe?1:0,k.s,+k.dur.toFixed(2)]:0;
function distant(ch,a,dt){let k=ch.franchi;
 if(!Array.isArray(a)||a.length!==16||!a.every(Number.isFinite)||!MV[a[1]]){ch.franchi=null;return;}
 if(!k||k.n!==a[0]){const[n,m,t,x,y,z,fx,fz,h,f,b,D,y1,passe,s,dur]=a;if(Math.abs(b)>8||Math.abs(f)>8||h<0||h>4)return;
  k=ch.franchi={n,mv:MV[m],t,x,y,z,fx,fz,h,f,b,D,y1,passe:!!passe,s:s<0?-1:1,elan:0,recu:a};const sq=os(ch);G.franchir.preparer(k,sq.hy*sq.body.scale.y);k.dur=clamp(dur,.4,4);}
 else if(k.recu!==a){k.recu=a;k.t=Math.max(k.t,a[2]);}
 k.t+=dt;}
const localDe=P=>(o,x,y,z)=>local(o,P,x,y,z);
function caler(ch,k){const P=pose(ch);if(!P)return;const sq=os(ch),b=sq.body;ch.marche=null;ch.phase=undefined;
 /* les premiers instants : on glisse depuis la pose que l'on avait */
 if(!k.q0){k.q0=sq.tous.map(o=>o.quaternion.clone());k.p0=b.position.clone();}
 ch.franchit=true;G.franchir.poser(ch,sq,k,localDe(P),ik);
 const e=doux(k.t/.14);if(e<1){sq.tous.forEach((o,i)=>{Q.copy(o.quaternion);o.quaternion.slerpQuaternions(k.q0[i],Q,e);});b.position.lerpVectors(k.p0,V2.copy(b.position),e);recourber(ch);b.updateMatrix();}}
const recourber=ch=>{const r=ch.chest.rotation;ch.courber(r.x,r.y,r.z);};
/* fin (ou interruption) d'un franchissement : on rend la main en fondu */
function lacher(ch){if(!ch.franchit)return;ch.franchit=false;ch.marche=null;const sq=os(ch);ch.fondu={t:0,dur:.22,q:sq.tous.map(o=>o.quaternion.clone()),p:sq.body.position.clone()};
 redresser(sq);for(const j of sq.jambes)j.pied.rotation.set(0,0,0);}

/* ---------- ragdoll : des points reliés (verlet) qui pilotent les os ---------- */
/* 0 bassin, 1 cou, 2 tête, 3-4 épaules, 5 coude, 6 main, 7 coude, 8 main, 9-10 hanches, 11 genou, 12 pied, 13 genou, 14 pied */
const LIENS=[[0,1],[1,3],[1,4],[3,4],[9,10],[0,9],[0,10],[3,9],[4,10],[3,10],[4,9],[3,0],[4,0],[1,9],[1,10],[1,2],[2,3],[2,4],[3,5],[5,6],[4,7],[7,8],[9,11],[11,12],[10,13],[13,14]],
 /* écarts minimaux (m) : ni membre replié sur lui-même, ni jambes confondues */
 MINI=[[3,6,.25],[4,8,.25],[9,12,.45],[10,14,.45],[2,0,.55],[12,14,.14],[11,13,.14],[6,0,.18],[8,0,.18]];
function ragdoll(ch,vx,vz,vy){const P=pose(ch);if(!P||ch.rag)return false;const sq=os(ch),b=sq.body;ch.franchit=false;ch.courber(0,0,0);b.updateMatrix();
 const c=Math.cos(P.a),s=Math.sin(P.a),monde=v=>{return[P.x+v.x*c+v.z*s,P.y+v.y,P.z-v.x*s+v.z*c];};
 const pt=(parent,v)=>{const m=new T.Vector3().copy(v);for(let o=parent;o&&o!==ch.group;o=o.parent){o.updateMatrix();m.applyMatrix4(o.matrix);}return m;};
 const J=sq.jambes,B=sq.bras,bas=h=>h.children[0];const L=[];
 const hl=pt(b,J[0].haut.position),hr=pt(b,J[1].haut.position);
 L[9]=hl;L[10]=hr;L[0]=hl.clone().add(hr).multiplyScalar(.5);L[1]=pt(b,sq.head.position);L[2]=pt(sq.head,new T.Vector3(0,.22,0));
 for(let i=0;i<2;i++){const a=B[i],j=J[i];L[3+i]=pt(b,a.haut.position);L[5+i*2]=pt(a.haut,a.bas.position);L[6+i*2]=pt(bas(a.haut),new T.Vector3(0,a.s2[0],a.s2[1]));L[11+i*2]=pt(j.haut,j.bas.position);L[12+i*2]=pt(j.bas,new T.Vector3(0,j.s2[0],j.s2[1]));}
 const p=L.map(monde),dt=1/60,o=p.map((q,i)=>{const k=clamp(.55+(q[1]-P.y)*.5,.5,1.45),r=()=>(Math.random()-.5)*.5;return[q[0]-(vx*k+r())*dt,q[1]-((vy||0)*k+r())*dt,q[2]-(vz*k+r())*dt];});
 const d=(i,j)=>Math.hypot(p[i][0]-p[j][0],p[i][1]-p[j][1],p[i][2]-p[j][2]);
 ch.rag={p,o,long:LIENS.map(([i,j])=>d(i,j)),mini:MINI.map(([i,j,k])=>Math.min(k,d(i,j))),t:0,calme:0,acc:0,ech:b.scale.clone()};
 ch.fondu=null;ch.act=null;return true;}
const RAYON=[.13,.14,.12,.1,.1,.06,.05,.06,.05,.1,.1,.08,.06,.08,.06];
function simuler(r,dt){const w=W();r.acc=Math.min(.1,r.acc+dt);const h=1/60;
 while(r.acc>=h){r.acc-=h;r.t+=h;if(r.calme>.6)continue;let v=0;
  for(let i=0;i<15;i++){const p=r.p[i],o=r.o[i],x=p[0],y=p[1],z=p[2];const vx=(x-o[0])*.992,vy=(y-o[1])*.995,vz=(z-o[2])*.992;p[0]+=vx;p[1]+=vy-19*h*h;p[2]+=vz;o[0]=x;o[1]=y;o[2]=z;v+=Math.abs(vx)+Math.abs(vy)+Math.abs(vz);}
  for(let n=0;n<5;n++){for(let k=0;k<LIENS.length;k++)lier(r.p[LIENS[k][0]],r.p[LIENS[k][1]],r.long[k],false);for(let k=0;k<MINI.length;k++)lier(r.p[MINI[k][0]],r.p[MINI[k][1]],r.mini[k],true);}
  for(let i=0;i<15;i++){const p=r.p[i],o=r.o[i];
   /* les murs d'abord, puis le sol (avec frottement) */
   if((i<3||i===6||i===8||i===12||i===14)&&!w.libre(p[0],p[2],.06,p[1])){p[0]=o[0];p[2]=o[2];}
   const g=w.ground(p[0],p[2],p[1]+.2,.02)+RAYON[i];if(p[1]<g){p[1]=g;o[0]=lerp(o[0],p[0],.35);o[2]=lerp(o[2],p[2],.35);o[1]=lerp(o[1],g,.5);}}
  r.calme=v<.06&&r.t>.5?r.calme+h:0;}}
function lier(a,b,l,seulMin){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],d=Math.hypot(dx,dy,dz)||1e-4;if(seulMin&&d>=l)return;const k=(d-l)/d*.5;a[0]+=dx*k;a[1]+=dy*k;a[2]+=dz*k;b[0]-=dx*k;b[1]-=dy*k;b[2]-=dz*k;}
const PL=Array.from({length:15},()=>new T.Vector3()),X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),M4=new T.Matrix4(),D1=new T.Vector3(),D2=new T.Vector3();
function habiller(ch){const P=pose(ch);if(!P)return;const r=ch.rag,sq=os(ch),b=sq.body;for(let i=0;i<15;i++)local(PL[i],P,r.p[i][0],r.p[i][1],r.p[i][2]);
 Y.subVectors(PL[1],PL[0]).normalize();X.subVectors(PL[10],PL[9]);if(sq.jambes[0].cote>0)X.negate();X.addScaledVector(Y,-X.dot(Y)).normalize();Z.crossVectors(X,Y);
 b.quaternion.setFromRotationMatrix(M4.makeBasis(X,Y,Z));V.set(0,sq.hy,0).multiply(b.scale).applyQuaternion(b.quaternion);b.position.subVectors(PL[0],V);
 const inv=Q2.copy(b.quaternion).invert();
 sq.head.quaternion.setFromUnitVectors(V.set(0,1,0),D1.subVectors(PL[2],PL[1]).applyQuaternion(inv).normalize());
 const membre=(m,a,c,e)=>{D1.subVectors(PL[c],PL[a]).applyQuaternion(inv).normalize();m.haut.quaternion.setFromUnitVectors(V.set(0,m.s1[0],m.s1[1]).normalize(),D1);
  D2.subVectors(PL[e],PL[c]).applyQuaternion(inv).applyQuaternion(Q.copy(m.haut.quaternion).invert()).normalize();m.bas.quaternion.setFromUnitVectors(V.set(0,m.s2[0],m.s2[1]).normalize(),D2);};
 membre(sq.bras[0],3,5,6);membre(sq.bras[1],4,7,8);membre(sq.jambes[0],9,11,12);membre(sq.jambes[1],10,13,14);}
/* fin du ragdoll : on reprend la main en fondu ; renvoie la place et le cap du corps */
function finRag(ch){const r=ch.rag;if(!r)return null;ch.rag=null;ch.marche=null;const sq=os(ch),p=r.p,ax=p[1][0]-p[0][0],az=p[1][2]-p[0][2];
 ch.fondu={t:0,q:sq.tous.map(o=>o.quaternion.clone()),y:p[0][1]};
 for(const o of sq.tous)o.rotation.set(0,0,0);sq.body.rotation.x=-1.57;sq.body.position.set(0,.15,0);
 return{x:p[0][0],z:p[0][2],a:Math.atan2(-ax,-az)};}

/* ---------- suivi des personnages ---------- */
function suivreChar(ch){chars.add(ch);const anim=ch.anim,play=ch.play,stop=ch.stop,dispose=ch.dispose;
 ch.anim=(dt,etat,v)=>{ch.etat=etat;if(ch.rag)return;anim(dt,etat,v);};
 ch.play=(nom,dur)=>{if(nom==='fall'){const q=ch.pousse;ch.pousse=null;const P=pose(ch);play(nom,dur);if(P&&ch.group.visible&&pres(P)<45){const a=P.a;ragdoll(ch,q?q[0]:-Math.sin(a)*2.6,q?q[1]:-Math.cos(a)*2.6,q?q[2]:1.5);}return;}
  if(nom==='getup'&&ch.rag){relever(ch);}
  if(ch.rag)return;play(nom,dur);};
 ch.stop=()=>{if(ch.rag)finRag(ch);stop();};
 ch.dispose=()=>{chars.delete(ch);dispose();};
 ch.ragdoll=(vx,vz,vy)=>ragdoll(ch,vx,vz,vy);return ch;}
const pres=P=>{const J=GM().P;return dist(P.x,P.z,J.x,J.z);};
function relever(ch){const f=finRag(ch),n=ch.owner;if(f&&n&&n.ch===ch&&W().libre(f.x,f.z,.25,Math.max(0,n.y||0))){n.x=f.x;n.z=f.z;n.ang=f.a;n.kx=n.kz=n.ky=n.air=0;ch.group.position.set(n.x,W().ground(n.x,n.z,(n.y||0)+.3),n.z);ch.group.rotation.y=n.ang;}return f;}

/* ---------- le joueur renversé ---------- */
function renverser(vx,vz,vy){const g=GM(),P=g.P,ch=g.me;if(P.rag||P.car||P.ride||!ch)return false;P.climb=null;P.emote=null;P.pending=null;ch.group.position.set(P.x,P.y,P.z);ch.group.rotation.y=P.ang;
 if(!ragdoll(ch,vx,vz,vy))return false;P.rag={t:0,v:[+vx.toFixed(1),+vz.toFixed(1)]};return true;}
function aTerre(P,ch,dt){const k=P.rag;
 if(ch.rag){k.t+=dt;const p=ch.rag.p[0];if(W().libre(p[0],p[2],.3,Math.max(0,P.y))){P.x=p[0];P.z=p[2];}P.y=W().ground(P.x,P.z,P.y+.3);P.speed=0;P.vy=0;
  if(!P.dead&&k.t>1.6&&(ch.rag.calme>.25||k.t>3.5)){const f=finRag(ch);P.ang=f.a;ch.group.rotation.y=P.ang;ch.play('getup');k.leve=0;}return;}
 if(k.leve===undefined||(k.leve+=dt)>1.35){P.rag=null;}
 P.speed=0;ch.anim(dt,'idle');}
/* une voiture lancée qui nous touche */
function percute(){const g=GM(),P=g.P;if(P.car||P.ride||P.rag||P.dead||!g.state.running||P.iframes>0)return;
 for(const c of g.cars){const v=c.speed||0;if(Math.abs(v)<5.5||c.def.type==='boat')continue;const s=Math.sin(c.ang),k=Math.cos(c.ang),dx=P.x-c.x,dz=P.z-c.z;
  if(Math.abs(dx*s+dz*k)<c.v.len/2+.25&&Math.abs(dx*k-dz*s)<c.v.wid/2+.3&&P.y<1.2){if(renverser(s*v*.7,k*v*.7,Math.min(5,Math.abs(v)*.35))){g.hurt(Math.min(40,Math.round(Math.abs(v)*2)));P.iframes=2.5;G.audio.play('ko');}return;}}}

/* ---------- passe de fin d'image ---------- */
const liste=[];
function apres(dt){const g=GM();if(!g||!g.me)return;const J=g.P,moi=g.me;
 if(dt>0&&g.state.running)percute();
 const R=G.save.quality==='low'?14:24;liste.length=0;
 for(const ch of chars){if(!ch.group.visible)continue;const P=pose(ch);if(!P){ch.marche=null;ch.phase=undefined;ch.franchit=false;if(ch.rag)finRag(ch);continue;}const d=dist(P.x,P.z,J.x,J.z);
  if(ch.rag){if(d>60){finRag(ch);ch.fondu=null;continue;}simuler(ch.rag,dt);habiller(ch);continue;}
  const k=ch===moi?J.climb&&J.climb.mv&&J.climb:ch.franchi;if(k){caler(ch,k);continue;}if(ch.franchit)lacher(ch);
  if(d<R&&P.y>-.6&&DEBOUT.has(ch.etat))liste.push([ch===moi?-1:d,ch]);else{ch.marche=null;ch.phase=undefined;}}
 liste.sort((a,b)=>a[0]-b[0]);
 for(let i=0;i<liste.length;i++){const ch=liste[i][1];if(i<12&&!(ch===moi&&J.y>W().ground(J.x,J.z,J.y)+.25))pieds(ch,pose(ch),dt);else{ch.marche=null;ch.phase=undefined;}}
 for(const ch of chars){const f=ch.fondu;if(!f)continue;f.t+=dt;const dur=f.dur||.45,u=doux(f.t/dur),sq=os(ch),b=sq.body;if(!f.p)redresser(sq);
  sq.tous.forEach((o,i)=>{Q.copy(o.quaternion);o.quaternion.slerpQuaternions(f.q[i],Q,u);});if(f.p){b.position.x=0;b.position.lerpVectors(f.p,V2.copy(b.position),u);}recourber(ch);
  if(f.t>=dur){ch.fondu=null;redresser(sq);if(f.p)b.position.x=0;}}}
/* les axes que les gestes d'origine ne touchent jamais : on les remet à zéro après un ragdoll ou un franchissement */
function redresser(sq){sq.tous.forEach((o,i)=>{if(i<2)return;o.rotation.y=0;if(i!==2&&i!==4)o.rotation.z=0;});}

/* ---------- le parcours près du départ : murets, clôture, murs, marches ---------- */
/* [u, v, longueur, épaisseur, hauteur, genre] dans le repère de la rue de départ (u devant, v à droite) ; long côté en travers de u */
const OBST=[[-8,7,3.2,.35,.5],[-13,7,3.2,.3,1.1],[-18.5,7,3.6,.4,2.5]],MARCHES=[-23,7,3];
function construire(sc){const rue=G.rue,R=[-Math.sin(rue.CAP-Math.PI/2),-Math.cos(rue.CAP-Math.PI/2)];
 const pierre=new T.MeshStandardMaterial({color:'#b9ad97',roughness:.95}),chape=new T.MeshStandardMaterial({color:'#d9d3c4',roughness:.85}),bordure=new T.MeshStandardMaterial({color:'#d6d2c8',roughness:.9});
 const bloc=(x,z,ry,lx,h,lz,y0,mat)=>{const m=new T.Mesh(new T.BoxGeometry(lx,h,lz),mat);m.position.set(x,alt(x,z)+y0+h/2,z);m.rotation.y=ry;m.castShadow=G.qualite.niveau!=='low';m.receiveShadow=true;sc.add(m);return m;};
 const F=[Math.sin(rue.CAP),Math.cos(rue.CAP)],ryU=Math.atan2(F[0],F[1]);
 /* la bordure du trottoir de gauche, par tronçons (elle épouse la pente) */
 for(let u=-30;u<96;u+=2){const[x,z]=rue.P(u+1,-12.38);bloc(x,z,ryU,.24,HRUE-.06,2.02,.07,bordure);}
 for(const[u,v,l,e,h]of OBST){const n=Math.max(1,Math.ceil(l/1.2));
  for(let i=0;i<n;i++){const vv=v-l/2+(i+.5)*l/n,[x,z]=rue.P(u,vv),g=sol(x,z);
   bloc(x,z,ryU,l/n+.005,h-.07,e,g-.05,pierre);bloc(x,z,ryU,l/n+.005,.09,e+.08,g+h-.1,chape);}
  const coins=[];for(const[a,b]of[[-e/2,-l/2],[-e/2,l/2],[e/2,l/2],[e/2,-l/2]]){const[x,z]=rue.P(u+a,v+b);coins.push(x,z);}
  const[x,z]=rue.P(u,v);W().addPoly([coins],sol(x,z)+h,'muret');}
 /* trois marches et un palier, qu'on monte à pied */
 {const[u0,v,l]=MARCHES;for(let i=0;i<4;i++){const u=u0-i*.34,e=i<3?.34:1.4,uc=u0-i*.34-(e-.34)/2,h=.17*(Math.min(i,2)+1),[x,z]=rue.P(uc,v),g=sol(x,z);bloc(x,z,ryU,l,h+.05,e,g-.05,i%2?pierre:chape);
   const coins=[];for(const[a,b]of[[-e/2,-l/2],[-e/2,l/2],[e/2,l/2],[e/2,-l/2]]){const q=rue.P(uc+a,v+b);coins.push(q[0],q[1]);}W().addPoly([coins],g+h,'marche');}}}

function init(sc){SC=sc;if(!prets)indexer();construire(sc);}
return{envoi,distant,sol,init,apres,suivreChar,franchir,avancer,aTerre,renverser,ragdoll,OBST,ik,chars};
})();
/* le jeu lit le sol ici, et chaque personnage créé est suivi */
G.relief.H=(x,z)=>G.mouv.sol(x,z);
{const make=G.chars.make,shadow=G.chars.shadow;G.chars.make=look=>G.mouv.suivreChar(make(look));G.chars.shadow=(x,z)=>{const m=shadow(x,z);m.position.y=.02;return m;};}
