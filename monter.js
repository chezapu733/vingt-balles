/* Conducteurs et passagers : assis à leur place dans chaque véhicule (bassin, pieds, mains calés par IK),
   et courtes animations de montée / descente (porte des voitures, jambe par-dessus la selle, plat-bord).
   Purement visuel : le jeu change d'état tout de suite, on peut interrompre à tout moment, rien n'attend. */
'use strict';
G.monter=(()=>{
const T=THREE,CHEV=.085,DUR=.8;
const doux=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
const entre=(u,a,b)=>doux((u-a)/(b-a));
const alt=(x,z)=>G.carte.alt?G.carte.alt(x,z):0;
/* habitacles, d'après tools/voitures_fiches.py : toit, assise (z), pare-brise (z), ceinture de caisse, bas de caisse,
   portes avant [z arrière, z avant], places arrière possibles, écartement des sièges, volant [z, y] */
const CAB={puce:{H:1.5,sz:-.2,zf:.92,bz:.98,y0:.245,assise:.36,porte:[-.66,.73],arr:.72,x:.33,v:[.33,.875]},
 cargo:{H:2.36,sz:.92,zf:1.9,bz:1.3,y0:.62,assise:.36,porte:[.56,1.86],x:.46,v:[1.33,1.19]},
 ampere:{H:1.48,sz:-.12,zf:1.1,bz:.96,y0:.25,assise:.36,porte:[-.33,.95],arr:.86,x:.38,v:[.46,.855]},
 bison:{H:2.12,sz:-.3,zf:.98,bz:1.36,y0:.66,assise:.36,porte:[-.3,.9],arr:.92,x:.4,v:[.3,1.25]},
 fauve:{H:1.34,sz:-.36,zf:.95,bz:.88,y0:.235,porte:[-.58,.76],x:.37,v:[.2,.775]},
 raijin:{H:1.2,sz:-.34,zf:1.05,bz:.8,y0:.2,porte:[-.54,.76],x:.37,v:[.28,.7]}};

/* ---------- la place : cibles dans le repère du véhicule ---------- */
/* h : bassin ; r : buste (positif = penché en avant) ; p : chevilles [gauche -x, droite +x] ; m : mains ; toit : plafond */
function place(v,def,rang){const t=def.type;
 if(t==='car'){const C=CAB[def.id];if(!C)return null;const X=C.x||.4;if(rang>1&&!C.arr)return null;
  const avant=rang<2,x=rang===0?X:rang===1?-X:rang===2?X:-X,hz=C.sz-.02-(avant?0:C.arr),sol=C.y0+.1,bas=C.H<1.35,hy=bas?C.y0+.27:Math.min(C.y0+(C.assise||.41),C.H-.85);
  const pz=Math.min(C.zf-.12,hz+(bas?.8:.7))-(avant?0:.12),[wz,wy]=C.v;
  return{h:[x,hy,hz],r:bas?-.46:-.2,toit:C.H-.04-(avant?0:.05),p:[[x-.13,sol+CHEV,pz],[x+.13,sol+CHEV,pz]],
   m:rang===0?[[x-.17,wy-.01,wz-.07],[x+.17,wy-.01,wz-.07]]:null,C,cote:Math.sign(x)};}
 if(t==='moto'||t==='scooter'){const s=t==='scooter',p=rang>0,h=[0,s?.99:.98,(s?-.38:-.34)-(p?.36:0)];
  const pieds=s?[[-.13,.41,p?-.2:.18],[.13,.41,p?-.2:.18]]:[[-.22,.46,p?-.45:-.02],[.22,.46,p?-.45:-.02]];
  return{h:[h[0],h[1]+(p?.04:0),h[2]],r:p?.12:s?.1:.5,p:pieds,m:p?null:s?[[-.31,1.11,.35],[.31,1.11,.35]]:[[-.33,1.08,.39],[.33,1.08,.39]],arret:!p,deux:true,cote:1};}
 if(t==='kart')return{h:[0,.32,-.34],r:-.28,p:[[-.14,.31,.44],[.14,.31,.44]],m:[[-.15,.65,.18],[.15,.65,.18]],cote:1};
 if(t==='boat'){const big=def.id==='eclair',L=big?3.2:2.1,w=big?1.2:.9,x=w*.36,z=-L*.22-.04;
  if(rang>1)return{h:[rang===2?.25:-.25,.6,-L*.68+.08],r:-.08,p:[[rang===2?.14:-.36,.39,-L*.68+.55],[rang===2?.36:-.14,.39,-L*.68+.55]],m:null,cote:rang===2?1:-1};
  const s=rang===0?-1:1;return{h:[s*x,.62,z],r:-.12,p:[[s*x-.12,.39,z+.5],[s*x+.12,.39,z+.5]],m:rang===0?[[-x-.13,.8,L*.02-.02],[-x+.13,.8,L*.02-.02]]:null,cote:s};}
 return null;}

/* ---------- pose ---------- */
const V=new T.Vector3(),M=new T.Matrix4();
/* le squelette, lu sur les os (indépendant de la marche) */
function squelette(ch){if(ch.assise)return ch.assise;const body=ch.body,aL=ch.armL,aR=ch.armR,lL=ch.legL,lR=ch.legR,wr=[ch.gun.position.y-.267,ch.gun.position.z];
 const jambe=(h,s)=>{const ky=h.position.y+s.position.y;return{haut:h,bas:s,s1:[s.position.y,s.position.z],s2:[CHEV-ky,-s.position.z],cote:Math.sign(h.position.x)||1};};
 const bras=(h,f)=>({haut:h,bas:f,s1:[f.position.y,f.position.z],s2:wr,cote:Math.sign(h.position.x)||1});
 const fL=aL.children[0],fR=aR.children[0],sL=lL.children[0],sR=lR.children[0];
 return ch.assise={jambes:[jambe(lL,sL),jambe(lR,sR)],bras:[bras(aL,fL),bras(aR,fR)],membres:[aL,fL,aR,fR,lL,sL,lR,sR],hy:lL.position.y};}
/* cible (repère du groupe) -> jambe ou bras, par l'IK de mouvement.js */
function vers(b,m,x,y,z,signe,w){b.updateMatrix();M.copy(b.matrix).invert();V.set(x,y,z).applyMatrix4(M).sub(m.haut.position);G.mouv.ik(m.haut,m.bas,m.s1,m.s2,V.x,V.y,V.z,signe,w);}
/* les membres sont indexés par leur côté : 0 = -x, 1 = +x, quel que soit l'ordre du squelette */
const cotes=l=>l[0].cote<l[1].cote?l:[l[1],l[0]];
const haut=(ch,sq)=>{const g=ch.body.children.length&&ch.group.children.find(o=>o.isSkinnedMesh),t=g&&g.geometry.userData.info&&g.geometry.userData.info.tete;return t?t[1][1]+t[0][1]+.03:1.78;};
/* q : {h,r,p,m,wm,toit} */
function poser(ch,q){if(ch.courber)ch.courber(0,0,0);const sq=squelette(ch),b=ch.body,sy=b.scale.y,hj=sq.hy*sy;let r=q.r,hx=q.h[0],hy=q.h[1],hz=q.h[2];
 if(q.toit){const L=ch.torse||(ch.torse=haut(ch,sq)*sy-hj);let dep=hy+Math.cos(r)*L-q.toit;
  if(dep>0){r=-Math.min(.62,Math.max(-r,Math.acos(clamp((q.toit-hy)/L,-1,1))));dep=hy+Math.cos(r)*L-q.toit;if(dep>0)hy-=Math.min(.12,dep);}}
 b.rotation.set(r,0,0);b.position.set(hx,hy-Math.cos(r)*hj,hz-Math.sin(r)*hj);
 const J=cotes(sq.jambes),B=cotes(sq.bras);
 for(let i=0;i<2;i++){const p=q.p[i];vers(b,J[i],p[0],p[1],p[2],1,1);
  const s=i?1:-1,m=q.m?q.m[i]:[hx+s*.13,hy+.13,hz+.24],w=q.wm===undefined?1:q.wm;if(w>0)vers(b,B[i],m[0],m[1],m[2],-1,w);}
 ch.head.rotation.x=-r*.75;ch.head.rotation.z=0;}
/* on quitte la place : les axes que les gestes ne touchent pas sont remis à zéro */
function lever(ch){ch.siege=null;ch.body.position.set(0,0,0);ch.body.rotation.set(0,0,0);for(const o of squelette(ch).membres){o.rotation.y=0;o.rotation.z=0;}}
function cibles(ch,sg,vit){const S=sg.S;let p=S.p,h=S.h,r=S.r;
 /* à l'arrêt en deux-roues : le pied gauche au sol */
 if(S.arret){const k=sg.k===undefined?(sg.k=vit<.6?1:0):sg.k;if(k>0){const sol=[-.34,CHEV,-.08],a=p[0];p=[[lerp(a[0],sol[0],k),lerp(a[1],sol[1],k),lerp(a[2],sol[2],k)],p[1]];h=[h[0]-.05*k,h[1]-.04*k,h[2]];r=lerp(r,Math.min(r,.12),k);}}
 return{h,r,p,m:S.m,toit:S.toit};}
/* installe le personnage à sa place ; faux si ce véhicule n'en a pas pour lui (il reste caché) */
function installer(ch,v,def,rang){if(ch.group.parent!==v.group)v.group.add(ch.group);
 const S=place(v,def,rang),g=ch.group;
 if(!S){if(ch.siege)lever(ch);g.position.set(0,0,0);g.rotation.set(0,0,0);g.visible=false;return false;}
 g.visible=true;const neuf=!ch.siege||ch.siege.v!==v||ch.siege.rang!==rang;
 if(neuf){ch.siege={v,def,rang,S};g.position.set(0,0,0);g.rotation.set(0,0,0);if(!ch.trans){ch.anim(1,def.type==='car'||def.type==='kart'?'sit':'ride',0);poser(ch,cibles(ch,ch.siege,0));}}
 return true;}

/* ---------- la porte des voitures : la tôle du flanc est découpée le temps de l'animation ---------- */
const DECOUPES=new Map();
/* la tôle gardée reprend les sommets du modèle (seuls les triangles changent) ; seuls ceux du bord de la porte sont recoupés */
function decouper(geo,s,C,W){const k=geo.uuid+'|'+s+'|'+C.porte;let d=DECOUPES.get(k);if(d)return d;
 const noms=['position','normal','color','pbr'].filter(n=>geo.attributes[n]),A=noms.map(n=>geo.attributes[n]),I=geo.index.array,P=geo.attributes.position,garde=[],bord=noms.map(()=>[]),porte=noms.map(()=>[]);
 const som=i=>A.map(a=>[a.getX(i),a.getY(i),a.getZ(i)]),mel=(a,b,t)=>a.map((v,k)=>v.map((x,j)=>x+(b[k][j]-x)*t));
 const ecrire=(dst,poly)=>{for(let i=1;i+1<poly.length;i++)for(const p of[poly[0],poly[i],poly[i+1]])p.forEach((v,k)=>dst[k].push(v[0],v[1],v[2]));};
 const[za,zb]=C.porte,plans=[[2,za,1],[2,zb,-1],[1,C.y0+.13,1],[1,C.H-.09,-1]],lire=['getX','getY','getZ'];
 const ouvrant=poly=>{ecrire(porte,poly);
  /* l'intérieur de la portière : la même forme, retournée et sombre */
  ecrire(porte,poly.slice().reverse().map(p=>p.map((v,k)=>noms[k]==='normal'?[-v[0],-v[1],-v[2]]:noms[k]==='color'?[.025,.025,.03]:noms[k]==='position'?[v[0]-s*.012,v[1],v[2]]:noms[k]==='pbr'?[.75,0,0]:v)));};
 for(let t=0;t<I.length;t+=3){const ia=I[t],ib=I[t+1],ic=I[t+2],cx=(P.getX(ia)+P.getX(ib)+P.getX(ic))/3,cy=(P.getY(ia)+P.getY(ib)+P.getY(ic))/3;
  let dedans3=true,hors=cx*s<W/2-(cy>C.bz?.36:.17);
  if(!hors)for(const[axe,val,sens]of plans){const g=lire[axe],da=(P[g](ia)-val)*sens,db=(P[g](ib)-val)*sens,dc=(P[g](ic)-val)*sens;if(da<0&&db<0&&dc<0){hors=true;break;}if(da<0||db<0||dc<0)dedans3=false;}
  if(hors){garde.push(ia,ib,ic);continue;}
  let poly=[som(ia),som(ib),som(ic)];
  if(!dedans3)for(const[axe,val,sens]of plans){const dedans=[],dehors=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a[0][axe]-val)*sens,db=(b[0][axe]-val)*sens;
     (da>=0?dedans:dehors).push(a);if((da>=0)!==(db>=0)){const m=mel(a,b,da/(da-db));dedans.push(m);dehors.push(m);}}
   if(dehors.length>2)ecrire(bord,dehors);poly=dedans;if(poly.length<3)break;}
  if(poly.length>2)ouvrant(poly);}
 const faire=L=>{if(!L[0].length)return null;const g=new T.BufferGeometry();noms.forEach((n,k)=>g.setAttribute(n,new T.Float32BufferAttribute(L[k],3)));g.computeBoundingSphere();g.userData.shared=true;return g;};
 const reste=new T.BufferGeometry();noms.forEach((n,k)=>reste.setAttribute(n,A[k]));reste.setIndex(new T.BufferAttribute(nv32(garde,P.count),1));reste.computeBoundingSphere();reste.userData.shared=true;
 d={reste,bord:faire(bord),porte:faire(porte)};DECOUPES.set(k,d);return d;}
const nv32=(l,n)=>n<65536?new Uint16Array(l):new Uint32Array(l);
function ouvrir(v,def,s,o){const C=CAB[def.id];if(!C)return;let d=v.porte;
 if(o<=.001){fermer(v);return;}
 if(d&&d.s!==s){fermer(v);d=null;}
 if(!d){const W=v.wid,hx=s*(W/2-.08),hz=C.porte[1],base=v.fin||v.group,pivot=new T.Group();pivot.position.set(hx,0,hz);d=v.porte={s,pivot,avant:[],ajouts:[pivot]};
  const ajout=(geo,me,parent)=>{const p=new T.Mesh(geo,me.material);p.renderOrder=me.renderOrder;p.userData.ombre=true;parent.add(p);return p;};
  for(const me of base.children.slice()){if(!me.isMesh||!me.geometry.userData.shared||!me.geometry.index)continue;const c=decouper(me.geometry,s,C,W);d.avant.push([me,me.geometry]);me.geometry=c.reste;
   if(c.bord)d.ajouts.push(ajout(c.bord,me,base));
   if(c.porte)ajout(c.porte,me,pivot).position.set(-hx,0,-hz);}
  base.add(pivot);}
 d.pivot.rotation.y=-s*1.15*o;d.t=0;}
function fermer(v){const d=v.porte;if(!d)return;for(const[me,g]of d.avant)me.geometry=g;for(const o of d.ajouts)o.parent.remove(o);v.porte=null;}

/* ---------- monter, descendre ---------- */
const actifs=new Set();
/* position du monde (jeu) -> repère du véhicule, hauteurs au-dessus de son origine, relief compris */
function local(v,x,y,z){const g=v.group.position,a=v.group.rotation.y,c=Math.cos(a),s=Math.sin(a),dx=x-g.x,dz=z-g.z;return[dx*c-dz*s,y+alt(x,z)-g.y-alt(g.x,g.z),dx*s+dz*c];}
function monde(v,p){const g=v.group.position,a=v.group.rotation.y,c=Math.cos(a),s=Math.sin(a),x=g.x+p[0]*c+p[2]*s,z=g.z-p[0]*s+p[2]*c;return[x,g.y+alt(g.x,g.z)+p[1]-alt(x,z),z];}
const solY=(x,z)=>(G.world.isWater(x,z)?0:G.mouv.sol(x,z));
function finir(ch){const t=ch.trans;if(!t)return;ch.trans=null;ch.marche=null;actifs.delete(ch);if(t.v.porte)fermer(t.v);
 if(t.sens<0)lever(ch);}
/* départ / arrivée : debout à côté de la place, sur le sol */
function dehors(ch,v,def,S,x,z){const hj=squelette(ch).hy*ch.body.scale.y,l=local(v,x,solY(x,z),z),s=l[0]===0?S.cote:Math.sign(l[0]),bateau=def.type==='boat',bord=def.type==='car'?v.wid/2+.34:bateau?v.wid/2-.16:def.type==='kart'?.85:.52;
 const dz=S.C?clamp((S.C.porte[0]+S.C.porte[1])/2,S.h[2]-.35,S.h[2]+.45):S.h[2]+.05,sw=monde(v,[s*bord,0,dz]),
 /* en bateau on enjambe le plat-bord : le départ est dessus, pas sur l'eau */
 g=bateau?.57:local(v,sw[0],solY(sw[0],sw[2]),sw[2])[1];
 return{s,h:[s*bord,g+hj-.015,dz],p:[[s*bord-.11,g+CHEV,dz],[s*bord+.11,g+CHEV,dz]]};}
function entrer(ch,v,def,depuis){if(!ch.siege)return;const S=ch.siege.S;finir(ch);if(def.type==='boat'&&!depuis)return;
 const D=dehors(ch,v,def,S,depuis.x,depuis.z),d=local(v,depuis.x,depuis.y||solY(depuis.x,depuis.z),depuis.z);
 /* on part de là où l'on était, sans que ce soit trop loin */
 const ex=clamp(d[0]-D.h[0],-1.2,1.2),ez=clamp(d[2]-D.h[2],-1.2,1.2);ch.trans={sens:1,t:0,v,def,D,ex,ez};actifs.add(ch);image(ch,0);}
function sortir(ch,v,def,rang,vers_){const S=place(v,def,rang);if(!S||!v.group.parent)return;finir(ch);
 const D=dehors(ch,v,def,S,vers_.x,vers_.z);ch.trans={sens:-1,t:0,v,def,S,D,vers:vers_};actifs.add(ch);}
/* k : 0 debout dehors, 1 assis */
function melange(t,S,k,ex,ez){const D=t.D,type=t.def.type,car=type==='car',deux=type==='moto'||type==='scooter',bat=type==='boat';
 const m=entre(k,.18,.85),h=[lerp(D.h[0],S.h[0],m)+ex,lerp(D.h[1],S.h[1],car?entre(k,.15,.65):m),lerp(D.h[2],S.h[2],m)+ez];
 const arc=Math.sin(Math.PI*clamp((k-.15)/.75,0,1));
 if(deux)h[1]+=.13*arc;if(bat)h[1]+=.08*arc;
 /* on baisse la tête sous le toit, on se penche pour enjamber */
 const r=lerp(0,S.r,entre(k,.3,.9))+(car?.62:deux?.22:.3)*arc;
 const pied=i=>{const premier=(i?1:-1)!==D.s,u=premier?entre(k,.2,.58):entre(k,.45,.88),a=[D.p[i][0]+ex,D.p[i][1],D.p[i][2]+ez],b=S.p[i],w=Math.sin(Math.PI*u);
  const q=[lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)];
  if(deux&&premier){/* la jambe passe par-dessus l'arrière de la selle */q[1]+=w*(1.08-Math.max(a[1],b[1]));q[2]-=w*.55;}else q[1]+=w*(car?Math.max(.14,(S.C?S.C.y0+.26:.4)-Math.max(a[1],b[1])):bat?.2:.16);return q;};
 /* les bras pendent tant qu'on est debout, puis vont au volant, au guidon ou sur les cuisses */
 const j=entre(k,.5,.92),mains=[0,1].map(i=>{const s=i?1:-1,a=[h[0]+s*.25,h[1]-.06+.1*arc,h[2]+.03],b=S.m?S.m[i]:[h[0]+s*.13,h[1]+.13,h[2]+.24];return a.map((v,n)=>lerp(v,b[n],j));});
 return{h,r,p:[pied(0),pied(1)],m:mains,toit:k>.92?S.toit:0};}
function image(ch,dt){const t=ch.trans;if(!t)return;const v=t.v,def=t.def;
 if(!v.group.parent||ch.rag||!ch.group.parent||(t.sens>0&&(!ch.siege||ch.siege.v!==v||ch.group.parent!==v.group))){finir(ch);return;}
 t.t+=dt;const dur=def.type==='car'?DUR+.1:DUR,u=t.t/dur;
 if(u>=1||ch.climb||(t.sens<0&&t.vers.parti&&t.vers.parti())){finir(ch);return;}
 const k=t.sens>0?entre(u,.1,.9)*1:1-entre(u,.08,.95);
 if(def.type==='car'){const o=t.sens>0?entre(u,0,.16)*(1-entre(u,.76,.98)):entre(u,0,.18)*(1-entre(u,.72,.97));ouvrir(v,def,t.D.s,o);}
 const a=t.sens>0?1-entre(u,0,.22):0,q=melange(t,t.sens>0?ch.siege.S:t.S,k,(t.ex||0)*a,(t.ez||0)*a),g=ch.group;
 if(t.sens>0){g.position.set(0,0,0);g.rotation.set(0,0,0);poser(ch,q);return;}
 /* descente : le personnage est déjà rendu au monde ; on compose en repère véhicule puis on le replace */
 const P=g.parent,arr=1-entre(u,.62,1),h=q.h,w=monde(v,h),cible=t.vers,xw=lerp(cible.x,w[0],arr),zw=lerp(cible.z,w[2],arr),cap=v.group.rotation.y+wrap(cible.a()-v.group.rotation.y)*(1-arr);
 const dy=w[1]-h[1],yw=lerp(cible.y(),dy,arr);
 let lx=xw,ly=yw,lz=zw,la=cap;const J=P.userData.joueur?P:null;if(J){const c=Math.cos(J.rotation.y),s=Math.sin(J.rotation.y),ax=xw-J.position.x,az=zw-J.position.z;lx=ax*c-az*s;lz=ax*s+az*c;ly=yw-J.position.y;la=cap-J.rotation.y;}
 g.position.set(lx,ly,lz);g.rotation.set(0,la,0);
 /* à l'arrivée, les hauteurs se comptent depuis le sol où l'on se tient */
 const off=(t.D.p[0][1]-CHEV)*(1-arr),rel=p=>[p[0]-h[0],p[1]-off,p[2]-h[2]],hy=h[1]-off;
 poser(ch,{h:[0,hy,0],r:q.r,p:q.p.map(rel),m:q.m.map(p=>rel(p))});}
/* après le jeu et le mouvement, à chaque image */
function apres(dt){for(const ch of[...actifs])image(ch,dt);
 const gm=G.game;if(!gm||!gm.scene)return;const P=gm.P,vitesse=(sg,c)=>{const t=sg.def.type;if(t!=='moto'&&t!=='scooter')return;sg.k=clamp((sg.k===undefined?1:sg.k)+(Math.abs(c.speed||0)<.6?dt*5:-dt*5),0,1);};
 for(const c of gm.cars){const d=c.driver;if(!d||!d.siege)continue;const pres=dist(c.x,c.z,P.x,P.z)<45;d.group.visible=pres;if(pres&&d.siege.S.arret){const k=d.siege.k;vitesse(d.siege,c);if(k!==d.siege.k)poser(d,cibles(d,d.siege,c.speed));}}}
/* la pose assise vient après chaque geste */
function suivre(ch){const anim=ch.anim,dispose=ch.dispose;
 ch.anim=(dt,etat,vit)=>{const sg=ch.siege;if(sg&&ch.group.parent!==sg.v.group){if(ch.trans&&ch.trans.sens>0)finir(ch);lever(ch);}
  anim(dt,etat,vit);const s=ch.siege;if(s&&!ch.rag){if(s.S.arret)s.k=clamp((s.k===undefined?1:s.k)+(Math.abs(vit||0)<.6?dt*5:-dt*5),0,1);if(!ch.trans)poser(ch,cibles(ch,s,vit||0));}};
 ch.dispose=()=>{actifs.delete(ch);dispose();};return ch;}
{const make=G.chars.make;G.chars.make=look=>suivre(make(look));const apresM=G.mouv.apres;G.mouv.apres=dt=>{apresM(dt);apres(dt);};}
return{installer,entrer,sortir,lever,finir,place,CAB,actifs};
})();
