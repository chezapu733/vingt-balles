/* Personnages et véhicules : maillages à couleurs de sommets, animés par pièces */
'use strict';
(()=>{
const T=THREE,W=()=>G.world;
let MAT,NEON,FLASH;const GEOS={};
const geo=(k,f)=>GEOS[k]||(GEOS[k]=f());
const mats=()=>{if(!MAT){MAT=new T.MeshLambertMaterial({vertexColors:true});NEON=new T.MeshBasicMaterial({vertexColors:true});FLASH=new T.MeshLambertMaterial({vertexColors:true,emissive:0xb03040});}};
const M=(x,y,z,sx,sy,sz,ry,rx,rz)=>W().mtx(x,y,z,sx===undefined?1:sx,sy===undefined?1:sy,sz===undefined?1:sz,ry,rx,rz);
const C=h=>W().col(h);
const sph=()=>geo('sph',()=>new T.SphereGeometry(.5,14,10));
const sphLo=()=>geo('sphLo',()=>new T.SphereGeometry(.5,8,6));
const cap=()=>geo('cap',()=>new T.CapsuleGeometry(.5,1,4,10));
const half=()=>geo('half',()=>new T.SphereGeometry(.5,14,8,0,6.283,0,1.75));
/* tronçon de membre qui s'affine, raccordé par des boules de même diamètre */
const taper=(a,b)=>geo('t'+a+'_'+b,()=>new T.CylinderGeometry(a,b,1,10,1,true));
const cyl=()=>geo('cyl',()=>new T.CylinderGeometry(.5,.5,1,12));
const box=()=>geo('box',()=>new T.BoxGeometry(1,1,1));
const cone=()=>geo('cone',()=>new T.ConeGeometry(.5,1,8));
const tor=()=>geo('tor',()=>new T.TorusGeometry(.5,.09,6,14));
/* buste lisse : profil tourné, largeur 1 aux épaules, de y=0 (taille) à 1 (cou) */
const torso=f=>geo('torso'+(f?'f':'m'),()=>new T.LatheGeometry((f?[[0,0],[.34,0],[.31,.2],[.38,.45],[.46,.66],[.48,.8],[.42,.9],[.2,.98],[0,1]]:[[0,0],[.36,0],[.37,.2],[.43,.45],[.5,.68],[.52,.8],[.45,.91],[.2,.98],[0,1]]).map(q=>new T.Vector2(q[0],q[1])),16));
const mesh=(b,m)=>new T.Mesh(b.build(),m||MAT);

/* ---------- gestes : [moment 0..1, pose]. a=épaule, o=écart, e=coude, l=hanche, k=genou, b=buste, p=position ---------- */
const KEYS=['aL','oL','eL','aR','oR','eR','lL','kL','lR','kR','bx','by','bz','py','pz','hx','hy','hz','tL','tR','cx','cy','cz'];
const guard={aL:-.8,eL:-2,oL:.02,aR:-.8,eR:-2,oR:.02};
const G0=o=>Object.assign({},guard,o);
const ACTIONS={
 jab:{dur:.34,guard:1,frames:[[0,G0({})],[.16,G0({aR:-.45,eR:-2.35,oR:.1,by:.22,cy:.18,hy:-.24,bx:.06,py:-.03,kL:.22,kR:.22})],[.38,G0({aR:-1.66,eR:0,oR:-.08,by:-.38,cy:-.28,cx:.1,hy:.4,bx:.14,pz:.2,lL:-.4,kL:.35,lR:.3,aL:-.65,eL:-1.95})],[.5,G0({aR:-1.62,eR:-.04,oR:-.08,by:-.42,cy:-.32,cx:.12,hy:.44,bx:.15,pz:.21,lL:-.4,kL:.36,lR:.3,aL:-.65,eL:-1.95})],[.72,G0({aR:-1.15,eR:-1.1,by:-.2,cy:-.14,hy:.2,bx:.08,pz:.1,lL:-.2,lR:.15})],[1,G0({})]]},
 cross:{dur:.36,guard:1,frames:[[0,G0({})],[.16,G0({aL:-.45,eL:-2.35,oL:.1,by:-.24,cy:-.2,hy:.26,bx:.06,py:-.04,kL:.24,kR:.24})],[.39,G0({aL:-1.68,eL:0,oL:-.08,by:.42,cy:.34,cx:.12,hy:-.46,bx:.17,pz:.23,lR:-.4,kR:.35,lL:.3,aR:-.65,eR:-1.95})],[.52,G0({aL:-1.62,eL:-.05,oL:-.08,by:.46,cy:.38,cx:.14,hy:-.5,bx:.17,pz:.23,lR:-.4,kR:.36,lL:.3,aR:-.65,eR:-1.95})],[.74,G0({aL:-1.1,eL:-1.15,by:.22,cy:.16,hy:-.24,bx:.09,pz:.1,lR:-.2,lL:.15})],[1,G0({})]]},
 hook:{dur:.44,guard:1,frames:[[0,G0({})],[.22,G0({aR:.35,eR:-1.5,oR:.55,by:.42,cy:.34,cx:.08,cz:.1,hy:-.5,bx:.26,py:-.15,kL:.72,kR:.72,lL:-.35,lR:-.35})],[.38,G0({aR:-.6,eR:-1.4,oR:.5,by:0,cy:0,hy:0,bx:.1,py:-.05,kL:.4,kR:.4})],[.5,G0({aR:-1.38,eR:-1.35,oR:-.3,by:-.46,cy:-.36,cz:-.12,hy:.56,bx:-.08,py:.07,pz:.24,lL:-.3,lR:.3})],[.66,G0({aR:-1.65,eR:-1.3,oR:-.3,by:-.44,cy:-.42,hy:.6,bx:-.1,pz:.2,lL:-.25,lR:.25})],[.84,G0({aR:-1.1,eR:-1.8,by:-.16,cy:-.14,hy:.2})],[1,G0({})]]},
 kick:{dur:.56,guard:1,frames:[[0,G0({})],[.14,G0({lR:.25,kR:.5,bx:.12,cx:.08,py:-.07,kL:.35,lL:-.15,by:.18,cy:.14})],[.28,G0({lR:-1.05,kR:2,bx:-.1,py:.02,kL:.25,by:.28,cy:.14,aL:-.9,oL:.4,aR:-.3,oR:.45,eR:-1.3})],[.44,G0({lR:-1.7,kR:.04,bx:-.3,cx:-.16,by:-.2,cy:-.16,pz:.14,kL:.3,hx:.22,aL:-1.2,oL:.7,aR:.5,oR:.7,eR:-.7})],[.56,G0({lR:-1.66,kR:.1,bx:-.32,cx:-.16,by:-.25,cy:-.18,pz:.13,kL:.32,hx:.22,aL:-1.15,oL:.65,aR:.45,oR:.65,eR:-.7})],[.72,G0({lR:-1.15,kR:1.75,bx:-.16,cx:-.06,pz:.05,kL:.28})],[.87,G0({lR:-.2,kR:.55,bx:.06,py:-.06,kL:.35,lL:-.15})],[1,G0({})]]},
 swing:{dur:.55,guard:1,frames:[[0,G0({})],[.3,{aR:-2.3,oR:.9,eR:-1.1,aL:-1.9,oL:-.6,eL:-1.2,by:1.05,bx:-.08,lL:-.3,lR:.3}],[.5,{aR:-1.35,oR:-.15,eR:-.15,aL:-1.3,oL:-.55,eL:-.4,by:-.85,bx:.25,pz:.2,lL:-.5,kL:.4,lR:.35}],[.68,{aR:-.9,oR:.5,eR:-.3,aL:-1,oL:-.7,eL:-.6,by:-1.2,bx:.2,pz:.14}],[1,G0({})]]},
 shoot:{dur:.3,frames:[[0,{aR:-1.55,eR:0,aL:-1.35,eL:-.5,oL:-.4}],[.18,{aR:-2.02,eR:-.25,aL:-1.75,eL:-.6,oL:-.4,bx:-.12,pz:-.06}],[1,{aR:-1.55,eR:0,aL:-1.35,eL:-.5,oL:-.4}]]},
 boom:{dur:.6,frames:[[0,{aR:-1.5,eR:-.1,aL:-1.45,eL:-.3,oL:-.45}],[.16,{aR:-2.2,eR:-.5,aL:-2.05,eL:-.7,oL:-.45,bx:-.34,pz:-.2,lR:.45,kR:.2,lL:-.2}],[1,{aR:-1.5,eR:-.1,aL:-1.45,eL:-.3,oL:-.45}]]},
 hitHead:{dur:.55,frames:[[0,{}],[.18,{bx:-.34,cx:-.24,by:.3,cy:.16,hx:-.45,pz:-.16,aL:.3,oL:1.1,eL:-.7,aR:.45,oR:.9,eR:-.9,lL:-.35,kL:.3,lR:.2,kR:.15,py:-.02}],[.5,{bx:-.16,cx:-.08,by:.12,hx:.15,pz:-.1,aL:0,oL:.6,eL:-.8,aR:.1,oR:.5,eR:-.8}],[.75,{bx:.12,aL:-.3,aR:-.3,eL:-1,eR:-1}],[1,{}]]},
 hitSide:{dur:.55,frames:[[0,{}],[.18,{bx:-.14,by:-.48,cy:-.36,hy:-.5,bz:.22,cz:.18,pz:-.1,aL:.5,oL:.9,eL:-.5,aR:-.7,oR:.4,eR:-1.4,lR:-.3,kR:.4}],[.55,{by:-.3,bz:.12,aL:.1,oL:.4,eL:-.8,aR:-.4,eR:-1}],[1,{}]]},
 hitBody:{dur:.7,frames:[[0,{}],[.16,{bx:.5,cx:.34,hx:-.2,pz:-.24,py:-.14,aL:-.75,oL:-.3,eL:-1.5,aR:-.75,oR:-.3,eR:-1.5,lL:-.5,kL:.85,lR:.1,kR:.6}],[.55,{bx:.42,cx:.24,py:-.12,pz:-.18,aL:-.7,oL:-.3,eL:-1.5,aR:-.7,oR:-.3,eR:-1.5,lL:-.4,kL:.7,kR:.5}],[1,{}]]},
 zap:{dur:.8,jitter:.8,frames:[[0,{}],[.1,{bx:-.25,aL:-1,oL:.8,aR:-1,oR:.8,kL:.4,kR:.4}],[.8,{bx:.1,aL:-.5,oL:.4,aR:-.5,oR:.4}],[1,{}]]},
 fall:{dur:.85,hold:1,frames:[[0,{}],[.16,{bx:-.35,by:.3,pz:-.1,aL:.4,oL:1,aR:.6,oR:1.1,lL:-.3,kL:.5,eL:-.6,eR:-.6}],[.45,{bx:-1,py:.12,pz:-.1,aL:-1.4,oL:1.3,aR:-1.9,oR:1.2,lL:-.9,kL:.9,lR:-.4,kR:.5,eL:-.4,eR:-.4}],[.68,{bx:-1.57,py:.16,aL:-2.7,oL:.9,aR:-2.3,oR:1.1,lL:-.35,kL:.3,lR:-.1,kR:.1,eL:-.2,eR:-.3}],[.8,{bx:-1.45,py:.26,aL:-2.4,oL:.9,aR:-2.1,oR:1,lL:-.55,kL:.6}],[1,{bx:-1.57,py:.15,aL:-2.85,oL:.55,eL:-.25,aR:-2.45,oR:.95,eR:-.5,lL:.05,kL:.15,lR:-.25,kR:.5}]]},
 getup:{dur:1.6,frames:[[0,{bx:-1.57,py:.15,aL:-2.85,oL:.55,aR:-2.45,oR:.95,lL:.05,kL:.15,lR:-.25,kR:.5,hx:0}],[.28,{bx:-1,py:.05,aL:.5,oL:.5,aR:.5,oR:.5,eL:-.4,eR:-.4,lL:-1.5,kL:1.9,lR:-1.2,kR:1.6,hx:.4}],[.55,{bx:.55,py:-.4,aL:-.6,aR:-.9,eL:-.6,eR:-.6,lL:-1.3,kL:2,lR:-.1,kR:1.6,hx:.3}],[.78,{bx:.3,py:-.14,lL:-.6,kL:.9,lR:-.2,kR:.5,aR:-.3,eR:-1,hz:.25}],[1,{}]]},
 land:{dur:.42,frames:[[0,{py:-.04,kL:.3,kR:.4,lL:-.3,lR:-.15,aL:-.7,aR:-.7,oL:.6,oR:.6,eL:-.5,eR:-.5}],[.18,{py:-.2,kL:.95,kR:1.05,lL:-.6,lR:-.5,bx:.24,cx:.12,aL:-.55,aR:-.55,oL:.5,oR:.5,eL:-.7,eR:-.7,hx:.2}],[.36,{py:-.27,kL:1.25,kR:1.3,lL:-.72,lR:-.65,bx:.3,cx:.2,aL:-.35,aR:-.45,oL:.35,oR:.35,eL:-.8,eR:-.8,hx:-.05}],[.68,{py:-.1,kL:.55,kR:.6,lL:-.32,lR:-.3,bx:.14,cx:.06,aL:-.15,aR:-.2,eL:-.4,eR:-.4,hx:-.08}],[1,{}]]},
 landHard:{dur:.85,frames:[[0,{py:-.08,kL:.5,kR:.6,lL:-.45,lR:-.2,aL:-1.2,aR:-1.2,oL:.7,oR:.7,eL:-.4,eR:-.4}],[.13,{py:-.46,kL:2,kR:1.9,lL:-1.35,lR:-.8,bx:.5,cx:.3,aL:-.8,aR:-1,oL:.6,oR:.35,eL:-.6,eR:-.35,hx:.4}],[.32,{py:-.52,kL:2.2,kR:2.05,lL:-1.5,lR:-.85,bx:.56,cx:.34,aL:-.55,aR:-1.05,oL:.7,oR:.2,eL:-.8,eR:-.2,hx:-.35}],[.55,{py:-.36,kL:1.6,kR:1.5,lL:-1,lR:-.6,bx:.38,cx:.22,aL:-.35,aR:-.6,oL:.4,oR:.2,eL:-.6,eR:-.5,hx:-.25}],[.8,{py:-.1,kL:.55,kR:.55,lL:-.3,lR:-.28,bx:.14,cx:.06,eL:-.35,eR:-.35}],[1,{}]]},
 landRun:{dur:.4,souple:1,frames:[[0,{}],[.28,{bx:.3,cx:.18,hx:-.2,oL:.45,oR:.45}],[.6,{bx:.2,cx:.08,hx:-.08,oL:.2,oR:.2}],[1,{}]]},
 dodge:{dur:.6,frames:[[0,{}],[.2,{bz:.5,aL:-.6,oL:1.4,aR:-2.2,oR:.6,lL:-.9,kL:1.4,lR:.3,kR:.6,hz:-.2}],[.65,{py:-.2,kL:1,kR:1,lL:-.5,lR:-.5,bx:.35,aL:-.6,aR:-.6,oL:.7,oR:.7}],[1,{}]]},
 wavehi:{dur:1.7,frames:[[0,{}],[.16,{aR:-2.6,oR:.35,eR:-.6,hz:.14}],[.34,{aR:-2.6,oR:.95,eR:-.3,hz:.14}],[.52,{aR:-2.6,oR:.35,eR:-.6,hz:.14}],[.7,{aR:-2.6,oR:.95,eR:-.3,hz:.1}],[.84,{aR:-2.4,oR:.5,eR:-.5}],[1,{}]]},
 lookaround:{dur:2.6,frames:[[0,{}],[.2,{hy:1,by:.22}],[.42,{hy:1,by:.22,hx:-.08}],[.62,{hy:-1,by:-.22}],[.85,{hy:-.9,by:-.18}],[1,{}]]},
 stretch:{dur:2.4,frames:[[0,{}],[.3,{aL:-2.95,aR:-2.95,oL:.35,oR:.35,eL:-.1,eR:-.1,bx:-.22,hx:-.3,py:.04}],[.6,{aL:-3.1,aR:-3.1,oL:.15,oR:.15,eL:-.4,eR:-.4,bx:-.28,bz:.18,hx:-.3,py:.05}],[.78,{aL:-2.9,aR:-2.9,oL:.4,oR:.4,bz:-.16,hx:-.2}],[1,{}]]},
 scratch:{dur:2,frames:[[0,{}],[.2,{aR:-2.5,oR:.55,eR:-2.1,hz:.22,hx:.12}],[.35,{aR:-2.5,oR:.55,eR:-2.45,hz:.22,hx:.12}],[.5,{aR:-2.5,oR:.55,eR:-2.1,hz:.22}],[.65,{aR:-2.5,oR:.55,eR:-2.45,hz:.22}],[.8,{aR:-2.5,oR:.55,eR:-2.1,hz:.2}],[1,{}]]},
 kickstone:{dur:1.1,frames:[[0,{}],[.35,{lR:.6,kR:.9,hx:.4,aL:-.4,aR:.3}],[.55,{lR:-.85,kR:.15,hx:.35,aL:.3,aR:-.4,bx:-.06}],[1,{}]]},
 point:{dur:1.1,frames:[[0,{}],[.18,{aR:-1.6,eR:0,oR:-.05,by:-.2,bx:.08,hy:.15}],[.8,{aR:-1.55,eR:0,oR:-.05,by:-.16,bx:.05}],[1,{}]]},
 fist:{dur:1.6,frames:[[0,{}],[.15,{aR:-2.3,eR:-1.6,oR:.3,bx:.1,hx:-.1}],[.3,{aR:-1.9,eR:-1,oR:.3,bx:.18}],[.45,{aR:-2.3,eR:-1.7,oR:.3,bx:.08}],[.6,{aR:-1.9,eR:-1,oR:.3,bx:.18}],[.75,{aR:-2.3,eR:-1.6,oR:.3}],[1,{}]]},
 taunt:{dur:1,frames:[[0,{}],[.3,{aR:-1.1,eR:-1.9,oR:.25,aL:-.9,eL:-1.5,oL:-.3,by:.4,hy:-.3}],[.45,{aR:-.95,eR:-1.7,oR:-.3,aL:-.95,eL:-1.6,oL:-.35,by:0,bx:.14,hx:.1}],[.7,{aR:-.95,eR:-1.7,oR:-.3,aL:-.95,eL:-1.6,oL:-.35,hz:.25}],[1,{}]]},
 reach:{dur:.45,frames:[[0,{}],[.4,{aR:-1.3,eR:-.3,bx:.35,py:-.14,kL:.6,kR:.6,lL:-.3,lR:-.3,hx:.2}],[1,{}]]},
 victory:{dur:2,guard:0,frames:[[0,{}],[.12,{py:-.17,kL:.8,kR:.8,lL:-.4,lR:-.4,aR:-.7,eR:-2,aL:-.3,bx:.2}],[.3,{py:.3,aR:-3,eR:0,aL:-3,eL:0,oL:.35,oR:.35,kL:.5,kR:.9,hx:-.25}],[.48,{py:-.12,kL:.6,kR:.6,lL:-.3,lR:-.3,aR:-1.5,eR:-2.1,aL:-.2,by:.35}],[.66,{py:.24,aR:-3,eR:-.1,aL:-2.6,oL:.6,oR:.2,by:-.3,hx:-.2}],[.84,{py:0,aR:-2.9,aL:-2.9,oL:.5,oR:.5,hx:-.15}],[1,{}]]}
};
/* ---------- personnage : corps d'après MakeHuman, habillés et exportés par Blender (persos.js) ; un seul maillage articulé ---------- */
const DEF={g:'f',skin:1,hair:2,hairC:1,top:1,pants:0,shoes:0,acc:0,outfit:''};
/* cut : 0 tee-shirt, 1 sweat à capuche, 2 veste ; low : 0 pantalon, 1 short, 2 jupe ; h, w : taille et carrure
   face : 0 à 2 (traits), 3 âgé ; build : 0 mince ou sportif, 1 moyen, 2 fort ; pat : 0 uni, 1 rayé, 2 à carreaux */
function randomLook(r){r=r||Math.random;const L=G.LOOK,n=a=>Math.floor(r()*a.length),any=a=>a[n(a)],g=r()<.5?'f':'m',u=r(),old=r()<.14,skin=n(L.skin),v=r();
 return{g,skin,hair:any(g==='m'?(old?[0,0,5]:[0,0,0,0,5,5,1,7,4,3]):(old?[1,3,3,0]:[1,1,2,2,2,3,3,6,7,0])),hairC:old?(v<.75?5:0):v<.95?any([0,0,0,1,1,1,2,2,3]):n(L.hairC),
  top:n(L.top),pants:n(L.pants),shoes:n(L.shoes),acc:r()<.62?0:n(L.acc),outfit:'',cut:Math.floor(r()*3),low:u<.68?0:u<.86||g==='m'?(old?0:1):2,
  h:+((old?.94:.95)+r()*.09).toFixed(3),w:+(.97+r()*.07).toFixed(3),bag:r()<.18?1:0,face:old?3:skin>=4?1:skin>=2&&r()<.5?2:0,build:any([0,1,1,1,2]),pat:any([0,0,0,0,0,1,1,2])};}
const faceOf=l=>l.face!==undefined?l.face:l.skin>=4?1:l.skin===2&&l.hairC===0?2:0;
const buildOf=l=>l.build!==undefined?l.build:l.w>1.04?2:l.w<.96?0:1;
/* implantation des cheveux : [angle depuis l'avant, hauteur] (la même que dans tools/personnages.py) */
const LINE=[[0,.285],[.55,.31],[.95,.37],[1.2,.5],[1.42,.46],[1.62,.47],[1.85,.6],[2.3,.7],[3.1416,.73]];
const BAGS=['#3d5a45','#8a3b2e','#2c3e66','#22232b','#a8782f'];
/* couleur de chaque matériau nommé par Blender */
function palette(l){const L=G.LOOK,c=h=>C(h).clone(),dk=(x,k)=>x.clone().multiplyScalar(k);
 /* couleurs de tissu un peu passées : moins « plastique » que les teintes de l'écran de création */
 const tissu=h=>{const x=c(h),g=x.r*.3+x.g*.55+x.b*.15;return x.lerp(new T.Color(g,g,g),.22).multiplyScalar(.86);};
 let top=tissu(L.top[l.top]),pants=tissu(L.pants[l.pants]),shoes=c(L.shoes[l.shoes]),sole=c('#d9dbe0'),shirt=c(l.outfit==='suit'?'#e8eaf0':l.top%2?'#e6e6ea':'#3a3d48');
 if(l.outfit==='cop'){top=c('#1d3160');pants=c('#171b2b');shoes=c('#111216');sole=c('#0a0a0d');shirt=c('#cfd6e6');}
 if(l.outfit==='work'){top=c('#e8741a');pants=c('#2b3044');shoes=c('#5c4028');sole=c('#2a2018');}
 if(l.outfit==='suit'){top=c('#1a1c24');pants=c('#1a1c24');shoes=c('#0c0c10');sole=c('#060608');}
 if(l.outfit==='mask'){pants=c('#181a22');top=c('#23252e');}
 const skin=c(L.skin[l.skin]).multiplyScalar(.94),hair=l.hairC===5?c('#b4b0aa'):c(L.hairC[l.hairC]);
 return{skin,white:c('#d6d6da'),iris:c(['#4a2c17','#2f5a78','#3f5a30','#2a1c14'][skin.r<.2?3:(l.skin+l.hairC+l.top)%4]),black:c('#0b0b0f'),hair,brow:dk(hair,l.hairC===5?.8:.45),
  stubble:skin.clone().lerp(hair,.66),top,topD:dk(top,.74),shirt,metal:c('#c4c8d0'),belt:c('#3b2617'),pants,shoes,sole,gold:c('#c9a043'),tie:c('#8e1d24'),pink:c('#d9458c'),cap:tissu(L.top[(l.top+3)%L.top.length]),
  beanie:tissu(L.top[(l.top+5)%L.top.length]),dark:c('#23252e'),copBlue:c('#1d3160'),bag:c(BAGS[(l.top+l.pants)%BAGS.length])};}
/* [rugosité, métal, famille] par matériau. Familles (lues par peau.js) : 0 peau, 1 tissu, 6 cheveux, 8 œil, 9 cuir des chaussures, 10 métal, 11 ceinture, 12 veste en cuir */
const SURF={skin:[.6,0,0],top:[.93,0,1],topD:[.93,0,1],pants:[.9,0,1],shoes:[.42,0,9],sole:[.85,0,1],belt:[.45,0,11],gold:[.24,1,10],metal:[.22,1,10],hair:[.48,0,6],stubble:[.75,0,1],white:[.08,0,8],iris:[.05,0,8],black:[.08,0,8],dark:[.7,0,1],bag:[.86,0,1],tie:[.45,0,1],shirt:[.86,0,1]};
const CUIRS=['#3a2416','#17171a','#5c3a20','#4a1a18'];
const PRAW=new WeakMap();
const part=o=>{let p=PRAW.get(o);if(p)return p;p=Object.entries(o).map(([m,[a,n,i,w,ao,uv]])=>({m,p:new Int16Array(b64(a)),n:new Int8Array(b64(n)),i:new Uint16Array(b64(i)),w:new Uint8Array(b64(w)),a:new Uint8Array(b64(ao)),u:uv?new Uint16Array(b64(uv)):null}));PRAW.set(o,p);return p;};
/* morceaux d'une apparence : [données, recalage, matériaux remplacés] ; recalage = [échelles, centre d'origine, centre d'arrivée] */
function pieces(l){const D=G.PERSOS,g=l.g==='f'?'f':'m',o=l.outfit,B=D.bodies[g+buildOf(l)],H=D.heads[g+faceOf(l)],P=B.parts,long=o==='suit'||o==='cop'||o==='mask'||(!o&&l.cut>0),low=o?0:l.low|0,out=[];
 const dy=B.piv.neck[1]-H.neck[1],dz=B.piv.neck[2]-H.neck[2],move=[[1,1,1],[0,0,0],[0,dy,dz]];
 /* cheveux et accessoires sont modelés sur une tête de référence, puis ajustés à celle-ci */
 const fit=ref=>[[H.r[0]/ref.r[0],H.r[1]/ref.r[1],H.r[2]/ref.r[2]],ref.c,[H.c[0],H.c[1]+dy,H.c[2]+dz]];
 out.push([H.parts,move],[long?P.long:P.tee,null],[P.hand,null],[P.shoes,null]);
 if(!long)out.push([P.fore,null]);
 out.push([low===1?P.shorts:low===2?P.skirt:P.pants,null]);if(low)out.push([P.shin,null]);
 if(o==='suit')out.push([P.d_suit,null]);else if(o==='cop')out.push([P.d_cop,null],[P.belt,[[1.13,1,1.13],[0,0,0],[0,0,0]]]);else if(!o)out.push([l.cut===1?P.d_hood:l.cut===2?P.d_jacket:P.d_tee,null]);
 const A=D.acc[g],fa=fit(D.heads[g+'0']),mask=o==='mask';
 out.push([D.hair[l.hair],fit(D.heads.m0),null,true]);
 if(l.acc&&!(o==='cop'&&l.acc>1)&&!(mask&&l.acc>1))out.push([A['acc'+l.acc],fa]);
 if(o==='cop')out.push([A.copcap,fa]);
 if(mask)out.push([A.mask,fa]);
 if(l.bag&&!o)out.push([P.bag,null]);
 return{list:out,piv:B.piv,head:[[H.r[0],H.r[1],H.r[2]],[H.c[0],H.c[1]+dy,H.c[2]+dz]]};}
function charGeo(l){const col=palette(l),S_=pieces(l),list=S_.list,hat=l.outfit==='cop'||l.acc===2||l.acc===3,[hr,hc]=S_.head,poils=[],B=G.PERSOS.bodies[(l.g==='f'?'f':'m')+buildOf(l)],piv=S_.piv,
 cuir=!l.outfit&&l.cut===2&&(l.pat|0)===2;if(cuir){col.top=C(CUIRS[(l.cuirC!=null?l.cuirC:l.top+l.pants)%4]).clone();col.topD=col.top.clone().multiplyScalar(.7);}let nv=0,ni=0;
 for(const e of list)for(const g of part(e[0])){nv+=g.p.length/3;ni+=g.i.length;}
 const P=new Float32Array(nv*3),N=new Float32Array(nv*3),K=new Float32Array(nv*3),SF=new Float32Array(nv*4),PO=new Float32Array(nv*3),UV=new Float32Array(nv*2).fill(-1),SI=new Uint16Array(nv*4),SW=new Float32Array(nv*4),I=new (nv>65535?Uint32Array:Uint16Array)(ni);let v=0,o=0;
 /* le cuir chevelu est teint dans la couleur des cheveux : aucune peau ne perce sous la coiffure, et les coupes rases y sont peintes */
 const rase=l.hair===4||l.hair===5,scalp=rase?col.stubble:col.hair,surCrane=(x,y,z)=>{const dx=x/hr[0],dy=(y-hc[1])/hr[1],dz=(z-hc[2])/hr[2],d=Math.hypot(dx,dy,dz)||1,a=Math.abs(Math.atan2(dx,dz));
  if(Math.abs(x)>hr[0]*1.03&&y<hc[1]+hr[1]*.25)return 0;/* les oreilles */
  let k=1;while(k<LINE.length-1&&a>LINE[k][0])k++;const A=LINE[k-1],B=LINE[k],lim=lerp(A[1],B[1],clamp((a-A[0])/(B[0]-A[0]),0,1))*Math.PI;return clamp((lim-(rase?0:.06)-Math.acos(clamp(dy/d,-1,1)))*9,0,1);};
 const denim=!l.outfit&&(l.pants===1||l.pants===4),top=l.outfit==='work'?5:!l.outfit&&l.cut!==2?[1,3,4][l.pat|0]||1:1;
 for(const[src,fit,,hairy]of list){const jupe=src===B.parts.skirt;for(const g of part(src)){const tete=g.m==='skin'&&!!g.u,c=col[g.m]||col.dark,m=g.p.length/3,sf=SURF[g.m]||[.8,0,1];
   const veste=cuir&&(g.m==='top'||g.m==='topD'),tis=veste?12:g.m==='top'?top:g.m==='pants'&&denim?2:sf[2],rug=veste?.4:sf[0];
   const po=g.m==='skin'?col.brow:tis===5?{r:S_.piv.sh[1],g:0,b:0}:null;
   for(let j=0;j<m;j++){const a=(v+j)*3;let x=g.p[j*3]/1e4,y=g.p[j*3+1]/1e4,z=g.p[j*3+2]/1e4;
    if(fit){const[s,from,to]=fit;x=to[0]+(x-from[0])*s[0];y=to[1]+(y-from[1])*s[1];z=to[2]+(z-from[2])*s[2];}
    /* sous un chapeau, les cheveux du dessus sont rabattus contre le crâne */
    if(hairy&&hat&&y>hc[1]+hr[1]*.34){const d=Math.hypot(x/(hr[0]*1.04),(y-hc[1])/(hr[1]*1.02),(z-hc[2])/(hr[2]*1.04));if(d>1){x/=d;y=hc[1]+(y-hc[1])/d;z=hc[2]+(z-hc[2])/d;}}
    P[a]=x;P[a+1]=y;P[a+2]=z;N[a]=g.n[j*3]/127;N[a+1]=g.n[j*3+1]/127;N[a+2]=g.n[j*3+2]/127;
    const ao=g.a[j]/255,shade=(1-.08*Math.max(0,-N[a+1]))*ao;
    /* la peau dans l'ombre reste chaude */
    const warm=g.m==='skin'?(1-ao)*.22:0;K[a]=c.r*(shade+warm);K[a+1]=c.g*shade;K[a+2]=c.b*shade;
    if(tete){const u=surCrane(x,y,z);if(u>0){K[a]+=(scalp.r*ao-K[a])*u;K[a+1]+=(scalp.g*ao-K[a+1])*u;K[a+2]+=(scalp.b*ao-K[a+2])*u;}}
    /* 4e valeur : finesse de la peau (oreilles, nez, mains), prise au vent (cheveux, jupe, pans), ou hauteur de la couture */
    let w4=0;const b=(v+j)*4;
    if(g.m==='skin'){if(tete){const ax=Math.abs(x);w4=ax>hr[0]*.96&&y<hc[1]+.025&&y>hc[1]-hr[1]*.55&&z<hc[2]+.03?.85:ax<.018&&z>hc[2]+hr[2]*.9&&y<hc[1]-.02?.3:.03;}else w4=y<piv.wr[1]?.22:.03;}
    else if(tis===6){w4=clamp((hc[1]-.04-y)/.14,0,1);if(!hat||y<hc[1]+hr[1]*.34){if(hairy)poils.push(v+j);}}
    else if(tis===9)w4=.046;else if(tis===11)w4=piv.hip[1]+.063;else if(tis===12)w4=piv.sh[1]-.075;
    else if(jupe)w4=clamp((piv.hip[1]+.03-y)/.3,0,1)*.8;
    else if(g.m==='top'||g.m==='topD')w4=Math.abs(x)<piv.sh[0]*.95&&y<piv.hip[1]+.15?.4*clamp((piv.hip[1]+.15-y)/.12,0,1):0;
    else if(g.m==='tie')w4=.45*clamp((piv.sh[1]-y)/.3,0,1);
    SF[b]=rug;SF[b+1]=sf[1];SF[b+2]=tis;SF[b+3]=w4;if(po){PO[a]=po.r;PO[a+1]=po.g;PO[a+2]=po.b;}
    if(g.u){UV[(v+j)*2]=g.u[j*2]/65535;UV[(v+j)*2+1]=g.u[j*2+1]/65535;}
    const w=g.w[j*3+2]/255,q=(v+j)*4;SI[q]=g.w[j*3];SI[q+1]=g.w[j*3+1];SW[q]=1-w;SW[q+1]=w;
    /* la colonne : au-dessus de la taille, la part du buste passe à l'os de la poitrine (12), en fondu */
    {const t=clamp((y-piv.hip[1]-.02)/.26,0,1);if(t>0){const u=t*t*(3-2*t);let p=0;for(const s of[0,1])if(SI[q+s]===0){const m=SW[q+s]*u;SW[q+s]-=m;p+=m;}if(p>0){SI[q+2]=12;SW[q+2]=p;}}}
    /* sous la cheville, le tibia passe la main à l'os du pied */
    if(y<.14){const t=clamp((.125-y)/.06,0,1);if(t>0)for(const s of[0,1]){const os=SI[q+s];if(os===7||os===9){const p=SW[q+s]*t,l=os===7?10:11,lib=SI[q+2]===l||!SW[q+2]?2:3;SI[q+lib]=l;SW[q+lib]+=p;SW[q+s]-=p;}}}}
   for(let j=0;j<g.i.length;j++)I[o+j]=g.i[j]+v;
   v+=m;o+=g.i.length;}}
 const geo=new T.BufferGeometry();const at=(n,a,k)=>geo.setAttribute(n,new T.BufferAttribute(a,k));
 at('position',P,3);at('normal',N,3);at('color',K,3);at('surf',SF,4);at('poil',PO,3);at('vis',UV,2);at('skinIndex',SI,4);at('skinWeight',SW,4);geo.setIndex(new T.BufferAttribute(I,1));
 const H=G.PERSOS.heads[(l.g==='f'?'f':'m')+faceOf(l)],f=H.face,dy=piv.neck[1]-H.neck[1],dz=piv.neck[2]-H.neck[2];
 geo.userData.info={face:f&&[f[0],f[1]+dy,f[2]+dz,f[3],f[4]+dy,f[5]+dz],peau:col.skin,poils,style:l.hair,tete:S_.head,alleger:lighten};return geo;}
/* version légère pour les personnages éloignés : les sommets proches sont fondus (grille de « cell » mètres) */
function lighten(src,cell){const at=src.attributes,P=at.position.array,SI=at.skinIndex.array,K=at.color.array,ids=new Map(),map=new Uint32Array(at.position.count),first=[],sum=[];
 for(let i=0;i<at.position.count;i++){const key=Math.round(P[i*3]/cell)+','+Math.round(P[i*3+1]/cell)+','+Math.round(P[i*3+2]/cell)+','+SI[i*4]+','+(K[i*3]*9|0)+','+(K[i*3+1]*9|0)+','+(K[i*3+2]*9|0);
  let k=ids.get(key);if(k===undefined){k=first.length;ids.set(key,k);first.push(i);sum.push([0,0,0,0]);}map[i]=k;const s=sum[k];s[0]+=P[i*3];s[1]+=P[i*3+1];s[2]+=P[i*3+2];s[3]++;}
 const geo=new T.BufferGeometry();for(const n in at){const a=at[n],k=a.itemSize,out=new a.array.constructor(first.length*k);for(let i=0;i<first.length;i++)for(let j=0;j<k;j++)out[i*k+j]=a.array[first[i]*k+j];geo.setAttribute(n,new T.BufferAttribute(out,k));}
 const Q=geo.attributes.position.array;for(let i=0;i<first.length;i++){const s=sum[i];Q[i*3]=s[0]/s[3];Q[i*3+1]=s[1]/s[3];Q[i*3+2]=s[2]/s[3];}
 const I=src.index.array,J=[],seen=new Set();for(let i=0;i<I.length;i+=3){const a=map[I[i]],b=map[I[i+1]],c=map[I[i+2]];if(a===b||b===c||a===c)continue;J.push(a,b,c);}
 geo.setIndex(J);return geo;}
function makeChar(look){mats();const l=Object.assign({},DEF,look),mat=G.peau.materiau('moyen');
 const group=new T.Group(),piv=G.PERSOS.bodies[(l.g==='f'?'f':'m')+buildOf(l)].piv;
 /* le squelette : mêmes noms que les gestes et postures, pivots pris sur la morphologie */
 const bone=(parent,x,y,z)=>{const b=new T.Bone();b.position.set(x,y,z||0);if(parent)parent.add(b);return b;};
 const{sh,el,wr,hip,kn,neck}=piv;
 const body=bone(null,0,0),chest=bone(body,0,0,0),head=bone(chest,0,neck[1],neck[2]);
 const arm=s=>{const a=bone(chest,s*sh[0],sh[1],sh[2]);return[a,bone(a,s*(el[0]-sh[0]),el[1]-sh[1],el[2]-sh[2])];};
 const leg=s=>{const a=bone(body,s*hip[0],hip[1],0);return[a,bone(a,s*(kn[0]-hip[0]),kn[1]-hip[1],kn[2])];};
 const[armL,foreL]=arm(-1),[armR,foreR]=arm(1),[legL,shinL]=leg(-1),[legR,shinR]=leg(1);
 const pied=(s,t)=>bone(t,0,.085-hip[1]-(kn[1]-hip[1]),-kn[2]),footL=pied(-1,shinL),footR=pied(1,shinR);
 const high=charGeo(l),info=high.userData.info,skin=new T.SkinnedMesh(high,mat);skin.add(body);group.add(skin);group.updateMatrixWorld(true);
 skin.bind(new T.Skeleton([body,head,armL,foreL,armR,foreR,legL,shinL,legR,shinR,footL,footR,chest]));
 /* volume fixe et large : un personnage couché ne doit pas disparaître au bord de l'écran */
 skin.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),2.3);
 if(l.h)body.scale.set(l.h*(l.w||1),l.h,l.h*(l.w||1));
 const gun=new T.Group();gun.position.set(wr[0]-el[0],wr[1]-el[1]+.267,wr[2]-el[2]);foreR.add(gun);gun.visible=false;
 const ch={group,body,chest,head,armL,armR,legL,legR,gun,look:l,lookAt:null,lean:0,style:'',t:Math.random()*9,swing:0,act:null,guard:0,flashT:0,weapon:''};
 /* l'os de la poitrine tourne autour de la taille ; au repos il ne bouge rien (les bras et la tête gardent leurs coordonnées) */
 const taille=hip[1]+.13,PV=new T.Vector3();
 ch.courber=(x,y,z)=>{chest.rotation.set(x,y,z);PV.set(0,taille,0).applyEuler(chest.rotation);chest.position.set(-PV.x,taille-PV.y,-PV.z);};
 /* ce que tient la main */
 ch.setWeapon=id=>{if(ch.weapon===id)return;ch.weapon=id;gun.traverse(o=>{if(o.geometry)o.geometry.dispose();});gun.clear();gun.visible=!!id&&id!=='poings';if(!gun.visible)return;const b=new (W().Builder)();
  if(id==='tel'){b.geo(box(),M(0,-.34,.04,.012,.14,.072),C('#14151a'));b.geo(box(),M(-.007,-.34,.04,.002,.12,.062),C('#7fb4e8'));}
  else if(id==='sac'){const k=['#d8c7a3','#2f3b52','#8a3b2e','#e9e9ee'][(l.top+l.pants)%4];b.geo(box(),M(.03,-.56,0,.12,.26,.3),C(k));for(const z of[-.06,.06])b.geo(box(),M(.02,-.39,z,.012,.1,.012),C('#3a2c22'));}
  else if(id==='batte'){b.geo(cyl(),M(0,-.3,.2,.05,.34,.05,0,Math.PI/2),C('#6b4226'));b.geo(cyl(),M(0,-.3,.56,.1,.42,.1,0,Math.PI/2),C('#c98a4b'));}
  else if(id==='taser'){b.geo(box(),M(0,-.32,.09,.07,.09,.17),C('#ffd21f'));b.geo(box(),M(0,-.32,.19,.05,.03,.04),C('#66e0ff'));}
  else if(id==='pompe'){b.geo(box(),M(0,-.32,.26,.07,.08,.62),C('#22242e'));b.geo(box(),M(0,-.34,-.06,.08,.11,.2),C('#6b4226'));}
  else{b.geo(box(),M(0,-.31,.11,.06,.08,.24),C('#22242e'));b.geo(box(),M(0,-.37,.04,.05,.11,.07),C('#3a2c22'));}
  const m=mesh(b);gun.add(m);};
 /* geste ponctuel (coup, tir, dégâts, chute) par-dessus la pose courante */
 ch.play=(name,dur)=>{const a=ACTIONS[name];if(!a)return;if(ch.act&&ch.act.name==='fall'&&name!=='fall'&&name!=='getup')return;ch.act={name,t:0,dur:dur||a.dur,frames:a.frames,hold:a.hold,jitter:a.jitter,souple:a.souple};if(a.guard)ch.guard=2.5;};
 ch.busy=()=>!!ch.act;
 ch.stop=()=>{ch.act=null;ch.guard=0;};
 ch.flash=sec=>{ch.flashT=sec;group.traverse(o=>{if(o.isMesh&&((o.userData.peau&&o.material!==FLASH)||o.material===MAT)){o.userData.mat=o.material;o.material=FLASH;}});};
 /* poses : idle, walk, run, jump, swim, climb, sit, ride, aim, wave */
 const P0={},ELAN=new Set(['idle','walk','run','panic']),AUSOL=new Set(['jump','swim','climb','sit','sitphone','sittalk','ride','sitfloor','pushup']);
 ch.anim=(dt,state,speed)=>{ch.t+=dt;const t=ch.t;const p=P0;for(const k of KEYS)p[k]=0;p.oL=p.oR=.07;p.eL=p.eR=-.12;
  const S1=Math.sin,A=Math.abs;
  if(state==='walk'||state==='run'||state==='panic'){const run=state!=='walk',v=speed||2,a=run?1:clamp(.3+v*.17,.35,.7);ch.swing+=dt*clamp(v*1.6/Math.sin(a),2.5,13);if(ch.phase!==undefined)ch.swing=ch.phase;/* cadence des pieds posés (mouvement.js) */const sn=S1(ch.swing),cs=Math.cos(ch.swing);p.lL=sn*a;p.lR=-sn*a;p.kL=.06+Math.max(0,-cs)*a*(run?1.9:1.3);p.kR=.06+Math.max(0,cs)*a*(run?1.9:1.3);const tr=clamp((v-2)/1.4,0,1),amp=lerp(.45*a,.7,tr);p.aL=-sn*amp+lerp(.04,.24,tr);p.aR=sn*amp+lerp(.04,.24,tr);p.eL=-lerp(.22,.85,tr)-Math.max(0,sn)*lerp(.25,.55,tr);p.eR=-lerp(.22,.85,tr)-Math.max(0,-sn)*lerp(.25,.55,tr);p.bx=run?.18:lerp(.03,.1,tr);p.by=sn*(run?.12:.05);p.py=A(cs)*(run?.08:.03);p.hy=-p.by*.8;p.bz=ch.lean;
   if(state==='panic'){p.aL=-2.7+S1(t*13)*.55;p.aR=-2.7-S1(t*13)*.55;p.oL=p.oR=.45;p.eL=p.eR=-.5;p.hy=S1(t*5)*.7;}
   else if(ch.style==='phone'&&!run){p.aR=-.55;p.eR=-1.85;p.oR=-.15;p.hx=.36;}
   else if(!run)p.hy+=S1(t*.55)*.22;}
  else if(state==='jump'){const court=(speed||0)>4;
   if(ch.vy===undefined){if(court){p.lL=-1.1;p.kL=.5;p.lR=.7;p.kR=1.4;p.aL=.6;p.aR=-1.9;p.eL=p.eR=-.9;p.bx=.22;}else{p.lL=-.8;p.kL=1.4;p.lR=.2;p.kR=.7;p.aL=p.aR=-2.3;p.eL=p.eR=-.4;p.bx=.08;}}
   else{/* extension à l'appel, jambes groupées au sommet, puis tendues vers le sol en redescendant ; longue chute : on mouline */
    const v=ch.vy,m=clamp((6.6-v)/6,0,1),d=clamp(-v/6,0,1),c=clamp((-v-8)/5,0,1);
    const pose=(ext,grp,des)=>lerp(lerp(ext,grp,m),des,d);
    if(court){p.lL=pose(-.9,-1.25,-.75);p.kL=pose(.9,.7,.35);p.lR=pose(.45,.3,-.15);p.kR=pose(.35,1.65,.75);p.aL=pose(.7,.2,-.5);p.aR=pose(-1.5,-1.7,-.9);p.eL=p.eR=-.9;p.bx=pose(.2,.24,.14);}
    else{p.lL=pose(-.15,-1,-.45);p.kL=pose(.2,1.6,.5);p.lR=pose(.15,-.55,-.15);p.kR=pose(.3,1.25,.35);p.aL=p.aR=pose(-2.5,-1.7,-.8);p.eL=p.eR=pose(-.3,-.6,-.4);p.bx=pose(-.04,.14,.08);}
    p.oL=p.oR=pose(.1,.35,.85);p.cx=pose(-.08,.1,.08);p.hx=pose(-.15,.05,.25);
    if(c>0){const q=t*11;p.aL=lerp(p.aL,-1.7+S1(q)*1.1,c);p.aR=lerp(p.aR,-1.7-S1(q)*1.1,c);p.oL=p.oR=lerp(p.oL,1.15,c);p.lL=lerp(p.lL,-.5+S1(q*.8)*.55,c);p.lR=lerp(p.lR,-.5-S1(q*.8)*.55,c);p.kL=lerp(p.kL,.9-S1(q*.8)*.4,c);p.kR=lerp(p.kR,.9+S1(q*.8)*.4,c);}}}
  else if(state==='swim'){if((speed||0)>.5){const sn=S1(t*5);p.aL=-2.6+sn*1.1;p.aR=-2.6-sn*1.1;p.eL=-.3-Math.max(0,sn);p.eR=-.3-Math.max(0,-sn);p.lL=sn*.4;p.lR=-sn*.4;p.kL=p.kR=.3;p.bx=.75;p.hx=-.55;p.hy=sn*.25;p.py=S1(t*3)*.05;}
   else{const sn=S1(t*3);p.aL=p.aR=-1;p.oL=p.oR=.85+sn*.35;p.eL=p.eR=-.7;p.lL=-.5+sn*.35;p.lR=-.5-sn*.35;p.kL=1-sn*.5;p.kR=1+sn*.5;p.bx=.14;p.py=S1(t*2.4)*.06;}}
  else if(state==='climb'){const sn=S1(t*9);p.aL=-2.5+sn*.45;p.aR=-2.5-sn*.45;p.eL=p.eR=-.7;p.lL=-.7-sn*.5;p.lR=-.7+sn*.5;p.kL=1.1+sn*.4;p.kR=1.1-sn*.4;p.hx=-.35;}
  else if(state==='sit'){p.lL=p.lR=-1.5;p.kL=p.kR=1.45;p.aL=-.75+ch.lean*.5;p.aR=-.75-ch.lean*.5;p.eL=p.eR=-.5;p.py=-.42;p.hy=-ch.lean*.4;
   if(ch.engin==='kart'){p.lL=p.lR=-1.75;p.kL=p.kR=.5;p.aL=-.85+ch.lean*.4;p.aR=-.85-ch.lean*.4;p.eL=p.eR=-.85;p.oL=p.oR=.1;}}
  else if(state==='ride'){p.lL=p.lR=-1.15;p.kL=p.kR=1.35;p.aL=p.aR=-1.1;p.eL=p.eR=-.35;p.bx=.3;p.py=-.12;p.oL=p.oR=.15;p.hx=-.22;p.hy=-ch.lean*.45;if(ch.engin==='moto'){p.lL=p.lR=-1.55;p.kL=p.kR=1.8;p.bx=.38;p.aL=p.aR=-1.15;p.eL=p.eR=-.18;}if(ch.engin==='scooter'){p.lL=p.lR=-1.45;p.kL=p.kR=1.45;p.bx=.1;p.py=-.14;p.aL=p.aR=-1.2;p.eL=p.eR=-.12;p.oL=p.oR=.07;p.hx=0;}if((speed||0)<.6){p.lL=-.45;p.kL=.45;p.oL=.35;p.bx=ch.engin==='moto'?.38:.12;p.hx=0;p.hy=S1(t*.7)*.5;}}
  else if(state==='aim'){p.aR=-1.55;p.eR=0;p.aL=-1.35;p.eL=-.5;p.oL=-.4;}
  else if(state==='wave'){p.aR=-2.6;p.oR=.45+S1(t*8)*.3;p.eR=-.6;p.py=S1(t*2)*.008;p.hz=.1;p.by=S1(t*1.3)*.08;}
  else if(state==='talk'){const u=S1(t*3.1),v=S1(t*1.7);p.aR=-.55-Math.max(0,u)*.55;p.eR=-1.2-u*.4;p.aL=-.12-Math.max(0,-v)*.5;p.eL=-.4-Math.max(0,-v)*.95;p.oL=p.oR=.16;p.hx=S1(t*4.3)*.09;p.hy=v*.16;p.by=v*.08;}
  else if(state==='call'){p.aR=-.42;p.eR=-2.5;p.oR=.24;p.hz=-.1;p.hy=S1(t*.5)*.35;p.hx=S1(t*3.7)*.05;p.aL=-.1-Math.max(0,S1(t*2.1))*.6;p.eL=-.5-Math.max(0,S1(t*2.1))*.8;p.oL=.12;}
  else if(state==='shop'){p.aL=p.aR=.34;p.eL=p.eR=-.55;p.oL=p.oR=-.04;p.hy=S1(t*.42)*.55;p.hx=.08+S1(t*.29)*.1;p.bx=.05+Math.max(0,S1(t*.23))*.12;}
  else if(state==='hips'){p.oL=p.oR=.55;p.aL=p.aR=.16;p.eL=p.eR=-1.45;p.tL=.9;p.tR=-.9;p.hy=S1(t*.6)*.5;p.bz=S1(t*.4)*.03;}
  else if(state==='sitphone'||state==='sittalk'){p.lL=p.lR=-1.5;p.kL=p.kR=1.45;p.py=-.42;p.aL=-.55;p.eL=-.9;
   if(state==='sitphone'){p.aR=-.75;p.eR=-1.5;p.oR=-.14;p.hx=.42;}else{p.aR=-.7-Math.max(0,S1(t*2.6))*.6;p.eR=-1.1;p.hy=S1(t*.8)*.5;}}
  else if(state==='phone'){p.aR=-.55;p.eR=-1.85+S1(t*7)*.04;p.oR=-.16;p.aL=S1(t*1.2)*.05;p.hx=.4;p.hy=-.05;p.bz=S1(t*.6)*.03;}
  else if(state==='radio'){p.aL=-.75;p.eL=-2.35;p.oL=-.05;p.hz=-.14;p.hy=S1(t*.9)*.45;}
  else if(state==='film'){p.aR=-1.45;p.eR=-.6;p.aL=-1.35;p.eL=-.8;p.oL=-.28;p.oR=-.12;p.by=S1(t*1.1)*.12;p.hx=.06;}
  else if(state==='cross'){p.aL=-.22;p.aR=-.34;p.eL=-1.75;p.eR=-1.65;p.tL=1.38;p.tR=-1.38;p.oL=p.oR=.04;p.bz=S1(t*.7)*.035;p.hy=S1(t*.5)*.45;p.py=S1(t*2)*.008;}
  else if(state==='cower'){const j=S1(t*31)*.035;p.py=-.44;p.lL=p.lR=-1.15;p.kL=p.kR=2.05;p.bx=.66+j;p.aL=p.aR=-2.5;p.eL=p.eR=-2.25;p.oL=p.oR=.28;p.hx=.36;p.bz=j;p.hy=S1(t*1.6)*.3;}
  else if(state==='handsup'){p.aL=p.aR=-2.92;p.oL=p.oR=.36;p.eL=p.eR=-.45;p.hy=S1(t*1.4)*.3;p.hx=.06;}
  else if(state==='cheer'){const u=S1(t*11);p.aL=-2.75+u*.32;p.aR=-2.75-u*.32;p.eL=p.eR=-.45;p.oL=p.oR=.32;p.py=A(S1(t*5.5))*.15;p.kL=p.kR=(1-A(S1(t*5.5)))*.4;p.lL=p.lR=-p.kL*.5;p.hx=-.15;}
  else if(state==='dance'){const b=t*7,sn=S1(b),h=S1(b/2),st=Math.floor(t/4)%3;p.py=A(sn)*.09-.04;p.kL=p.kR=.42*(1-A(sn));p.lL=p.lR=-p.kL*.5;
   if(st===0){p.by=h*.55;p.aR=-1.35+sn*.8;p.aL=-1.35-sn*.8;p.eL=p.eR=-1.55;p.oL=p.oR=.2;p.hz=h*.18;p.hy=-h*.3;}
   else if(st===1){p.aL=p.aR=-2.8;p.oL=.3+h*.4;p.oR=.3-h*.4;p.eL=p.eR=-.35;p.bz=h*.16;p.hz=-h*.2;p.lL-=Math.max(0,h)*.55;p.kL+=Math.max(0,h)*1;p.lR-=Math.max(0,-h)*.55;p.kR+=Math.max(0,-h)*1;}
   else{const up=S1(b/2)>0;p.aR=up?-2.55:-.55;p.oR=up?.75:-.5;p.eR=-.05;p.aL=-.35;p.oL=.85;p.eL=-1.6;p.by=up?-.35:.35;p.bz=up?-.08:.08;p.hx=up?-.25:.2;}}
  else if(state==='sitfloor'){p.py=-.8;p.lL=p.lR=-1.52;p.kL=.22;p.kR=.55;p.bx=-.18;p.kL=.5;p.kR=.6;p.aL=p.aR=.5;p.eL=p.eR=-.12;p.oL=p.oR=.22;p.hy=S1(t*.55)*.6;p.hx=.05;}
  else if(state==='pushup'){const u=(1+S1(t*3.6))/2;p.bx=1.42-u*.22;p.py=.09;p.pz=-.8;p.aL=p.aR=-p.bx+(1-u)*1.1;p.eL=p.eR=-(1-u)*2.1;p.oL=p.oR=.14+(1-u)*.3;p.hx=-.55;}
  else{p.aL=S1(t*1.6)*.04;p.aR=-p.aL;p.py=S1(t*2)*.008;p.hy=S1(t*.45)*.45*(S1(t*.17)>0?1:.25);p.hx=S1(t*.31)*.05;p.bz=S1(t*.5)*.018;}
  /* téléphone à l'oreille en marchant, sac ou parapluie à la main */
  if(state==='walk'){if(ch.style==='call'){p.aR=-.42;p.eR=-2.5;p.oR=.24;p.hz=-.1;}if(ch.weapon==='sac'){p.aR*=.25;p.eR=-.08;p.oR=.13;}}
  if(ch.umbrella&&(state==='walk'||state==='idle'||state==='talk'||state==='run'||state==='shop'||state==='cross')){p.aR=-.45;p.eR=-1.75;p.oR=.03;p.tR=0;}
  /* la tête suit ce qui l'intéresse */
  if(ch.lookAt!==null&&state!=='dance'&&state!=='pushup'&&state!=='cower'){p.hy=clamp(ch.lookAt-p.by,-1.15,1.15);p.hx*=.4;}
  if(ch.guard>0){ch.guard-=dt;if(state==='idle'){p.aL=p.aR=-.75;p.eL=p.eR=-1.95;p.oL=p.oR=.02;p.lL=-.22;p.lR=.2;p.kL=.3;p.kR=.2;p.bx=.1;p.py=-.04+Math.sin(t*7)*.012;}}
  if(ELAN.has(state)){const v=state==='idle'?0:speed||0,ry=group.rotation.y;
   if(ch.vl===undefined||ch.t-ch.vu>.5){ch.vl=v;ch.ry=ry;ch.rot=0;}
   /* écart à la vitesse lissée : positif au départ, négatif à l'arrêt */
   const s=clamp((v-ch.vl)/3.5,-1,1),w=dt>0?clamp(wrap(ry-ch.ry)/dt,-12,12):0;ch.vl+=(v-ch.vl)*Math.min(1,dt*4.5);ch.ry=ry;ch.rot+=(w-ch.rot)*Math.min(1,dt*9);ch.vu=ch.t;
   const dep=Math.max(0,s),arr=Math.max(0,-s),vire=clamp(ch.rot/7,-1,1);
   p.bx+=dep*.16-arr*.1;p.cx+=dep*.12-arr*.09;p.hx+=arr*.1-dep*.08;p.aL+=dep*.2-arr*.3;p.aR+=dep*.2-arr*.3;p.eL-=dep*.25+arr*.2;p.eR-=dep*.25+arr*.2;p.oL+=arr*.14;p.oR+=arr*.14;
   p.hy+=vire*.55;p.cy+=vire*.24;p.cz-=vire*clamp(v/6,0,1)*.14;if(v>2)p.bx+=Math.abs(vire)*.08;}
  let rate=16;const a=ch.act;
  if(a){a.t+=dt;let u=a.t/a.dur;if(u>=1){if(!a.hold)ch.act=null;u=1;}
   if(u<1||a.hold){const F=a.frames;let i=0;while(i<F.length-2&&u>F[i+1][0])i++;const A=F[i],B=F[i+1];let k=clamp((u-A[0])/((B[0]-A[0])||1),0,1);k=k*k*(3-2*k);
    for(const key of KEYS){const x=A[1][key],y=B[1][key];if(x===undefined&&y===undefined)continue;p[key]=lerp(x===undefined?p[key]:x,y===undefined?p[key]:y,k);}
    if(a.jitter&&u<a.jitter){p.aL+=(Math.random()-.5)*1.2;p.aR+=(Math.random()-.5)*1.2;p.bx+=(Math.random()-.5)*.4;p.by+=(Math.random()-.5)*.4;}rate=45;}}
  /* debout, quelle que soit la posture : le pied le plus bas touche le sol (ni flottement ni enfoncement) */
  if(!a&&!AUSOL.has(state)){const pied=(l,g)=>hip[1]*Math.cos(p.bx)-(hip[1]-kn[1])*Math.cos(p.bx+l)-kn[1]*Math.cos(p.bx+l+g);
   p.py=-Math.min(pied(p.lL,p.kL),pied(p.lR,p.kR))+(state==='run'||state==='panic'||state==='cheer'?Math.max(0,p.py)*.6:0);}
  const k=Math.min(1,dt*rate),to=(o,q,v)=>o[q]+=(v-o[q])*k;
  to(armL.rotation,'y',p.tL);to(armR.rotation,'y',p.tR);to(armL.rotation,'x',p.aL);to(armR.rotation,'x',p.aR);to(armL.rotation,'z',-p.oL);to(armR.rotation,'z',p.oR);to(foreL.rotation,'x',p.eL);to(foreR.rotation,'x',p.eR);
  to(legL.rotation,'x',p.lL);to(legR.rotation,'x',p.lR);to(shinL.rotation,'x',p.kL);to(shinR.rotation,'x',p.kR);for(const f of[footL,footR]){to(f.rotation,'x',0);to(f.rotation,'y',0);to(f.rotation,'z',0);}to(body.rotation,'x',p.bx);to(body.rotation,'y',p.by);to(body.rotation,'z',p.bz);to(body.position,'y',p.py);to(body.position,'z',p.pz);const kh=Math.min(1,dt*(a?30:9)),th=(q,v)=>head.rotation[q]+=(v-head.rotation[q])*kh;th('x',p.hx);th('y',p.hy);th('z',p.hz);
  {const c=chest.rotation;ch.courber(c.x+(p.cx-c.x)*k,c.y+(p.cy-c.y)*k,c.z+(p.cz-c.z)*k);}
  if(ch.flashT>0){ch.flashT-=dt;if(ch.flashT<=0)group.traverse(o=>{if(o.isMesh&&o.material===FLASH)o.material=o.userData.mat;});}};
 ch.dispose=()=>{high.dispose();group.traverse(o=>{if(o.geometry&&o.geometry!==shadowGeo&&!o.isSkinnedMesh)o.geometry.dispose();if(o.isSkinnedMesh)o.skeleton.dispose();});if(group.parent)group.parent.remove(group);};
 /* matières, détails de près, expressions : peau.js */
 G.peau.habiller(ch,skin,high,info);return ch;}

/* ombre douce sous les acteurs */
let shadowMat,shadowGeo;
function shadow(sx,sz){if(!shadowMat){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,4,32,32,32);gr.addColorStop(0,'rgba(0,0,0,.5)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8});shadowGeo=new T.PlaneGeometry(1,1);}
 const m=new T.Mesh(shadowGeo,shadowMat);m.rotation.x=-Math.PI/2;m.scale.set(sx,sz,1);m.position.y=.09;return m;}

/* ---------- véhicules ---------- */
/* volume à faces inclinées : bas (x±a0, z b0..c0) et haut (x±a1, z b1..c1) */
function frustum(B,a0,b0,c0,y0,a1,b1,c1,y1,color){const p=[[-a0,y0,b0],[a0,y0,b0],[a0,y0,c0],[-a0,y0,c0],[-a1,y1,b1],[a1,y1,b1],[a1,y1,c1],[-a1,y1,c1]];
 const face=(i,j,k,l)=>{const a=new T.Vector3(...p[i]),n=new T.Vector3(...p[j]).sub(a).cross(new T.Vector3(...p[l]).sub(a)).normalize();B.quad(p[i],p[j],p[k],p[l],[n.x,n.y,n.z],color);};
 face(3,2,6,7);face(1,0,4,5);face(2,1,5,6);face(0,3,7,4);face(7,6,5,4);face(0,1,2,3);}
function wheel(B,x,y,z,r,w){B.geo(cyl(),M(x,y,z,r*2,w,r*2,0,0,Math.PI/2),C('#16171d'));B.geo(cyl(),M(x,y,z,r*1.15,w+.03,r*1.15,0,0,Math.PI/2),C('#cfd4e2'));B.geo(cyl(),M(x,y,z,r*.45,w+.06,r*.45,0,0,Math.PI/2),C('#3a4060'));}
/* ---------- voitures modélisées dans Blender (models.js, par tools/voitures.py) ---------- */
/* matériaux : la tôle et les intérieurs (rugosité, métal et vernis par sommet), les feux, les vitres, les verres des optiques.
   Deux niveaux par voiture : le modèle fin (roues qui tournent, habitacle) et un modèle allégé pour le lointain et le stationnement */
let CARLIT,CARGLOW,CARGLASS,CARLENS,CAROMBRE,CARENV;const CARGEO=new Map(),BASE=new Map();
/* [rugosité, métal, vernis] */
const PBR={paint:[.28,.55,1],paintDark:[.34,.5,1],paint2:[.22,.35,1],black:[.55,.05,0],tire:[.86,0,0],chrome:[.16,1,0],rimDark:[.3,.85,.3],white:[.35,0,.5],seat:[.6,0,0],interior:[.72,0,0],leather:[.45,0,0],
 gloss:[.12,.2,1],alu:[.28,.95,.2],chromeSombre:[.22,.9,.4],disc:[.45,.9,0],caliperR:[.35,.2,1],caliperY:[.35,.2,1],gap:[.9,0,0],lensR:[.08,.2,1],miroir:[.04,1,0],verre_optique:[.04,.6,1],plateBleu:[.35,.1,.5],policeBleu:[.3,.4,1],vitre:[.05,.7,1]};
const FIXED={black:'#14151a',tire:'#0e0f11',chrome:'#d3d8e2',rimDark:'#3b404e',paint2:'#101117',glass:'#223044',vitre:'#0c131d',white:'#eceef2',seat:'#33241e',interior:'#1b1c22',leather:'#15151a',lightF:'#f6f4e6',lightR:'#ff2038',lensR:'#5a0610',
 amber:'#ff9d12',neon:'#23e6ff',screen:'#2a6f9a',gloss:'#07080a',alu:'#a4abb8',chromeSombre:'#4a505c',disc:'#6d6a66',caliperR:'#b3131c',caliperY:'#e8b214',gap:'#030304',lens:'#dfe8f2',miroir:'#aeb8c8',verre_optique:'#c9d6e6',plateBleu:'#1c3f9e',policeBleu:'#2a5bd0'};
const GLOW=['lightF','lightR','amber','neon','screen'];
const bucket=n=>GLOW.includes(n)?1:n==='glass'?2:n==='lens'?3:0;
/* décor reflété par la tôle quand la ville ne fournit pas le sien (scene.environment) */
function envCanvas(){const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,0,256);
 for(const[u,k]of[[0,'#3f66b8'],[.3,'#7fa6e6'],[.46,'#e8f0ff'],[.5,'#fff6e4'],[.53,'#6f6a72'],[.72,'#47454e'],[1,'#26252c']])gr.addColorStop(u,k);g.fillStyle=gr;g.fillRect(0,0,512,256);
 /* immeubles et enseignes à l'horizon, soleil et grands bandeaux clairs */
 for(let i=0;i<34;i++){const x=i*15+(i*7)%6,h=10+(i*13)%34;g.fillStyle=i%3?'#4a4d66':'#63586a';g.fillRect(x,130-h,12,h);if(i%5===1){g.fillStyle=i%2?'#ff5fb0':'#4be9ff';g.fillRect(x+4,130-h+4,3,h-8);}
  g.fillStyle='rgba(255,240,200,.5)';for(let y=134-h;y<126;y+=7)g.fillRect(x+2,y,8,2);}
 for(const[x,y,w,h]of[[40,30,120,14],[250,52,150,9],[430,22,60,22]]){const r=g.createRadialGradient(x+w/2,y+h/2,1,x+w/2,y+h/2,w/2);r.addColorStop(0,'rgba(255,255,255,.95)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.save();g.translate(x+w/2,y+h/2);g.scale(1,h/w*2);g.translate(-(x+w/2),-(y+h/2));g.fillRect(x,y+h/2-w/2,w,w);g.restore();}
 const env=new T.CanvasTexture(c);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;return env;}
function carMats(){if(CARLIT)return;CARENV=envCanvas();
 const low=G.save.quality==='low';
 CARLIT=new (low?T.MeshStandardMaterial:T.MeshPhysicalMaterial)({vertexColors:true,envMap:CARENV,roughness:1,metalness:1});
 if(!low){CARLIT.clearcoat=1;CARLIT.clearcoatRoughness=.05;}
 CARLIT.onBeforeCompile=sh=>{sh.vertexShader='attribute vec3 pbr;varying vec3 vPbr;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPbr=pbr;');
  sh.fragmentShader='varying vec3 vPbr;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor=vPbr.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vPbr.y;')
   .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=vPbr.z;\n#endif');};
 CARLIT.customProgramCacheKey=()=>'voiture';
 const verre=(color,opacity,metalness,envMapIntensity)=>new T.MeshStandardMaterial({color,roughness:.03,metalness,envMap:CARENV,envMapIntensity,transparent:true,opacity,depthWrite:false});
 CARGLASS=verre(0x58708c,.36,.85,1.5);CARLENS=verre(0xcfdcea,.16,.9,1.6);
 CARGLOW=new T.MeshBasicMaterial({vertexColors:true});
 /* porteur d'ombre : invisible, le modèle allégé projette l'ombre à la place du modèle fin */
 CAROMBRE=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});}
const b64=s=>{const t=atob(s),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a.buffer;};
/* positions, normales, matières et triangles d'une pièce : communs à toutes les couleurs (une seule copie en mémoire vidéo) */
function carBase(id,part,kind){const k=id+'|'+part+'|'+kind;if(BASE.has(k))return BASE.get(k);
 const src=G.MODELS[id][part]||{},list=Object.keys(src).filter(n=>bucket(n)===kind).map(name=>{const[p,n,i]=src[name];return{name,p:new Int16Array(b64(p)),n:new Int8Array(b64(n)),i:new Uint16Array(b64(i))};});
 let nv=0,ni=0;for(const g of list){nv+=g.p.length/3;ni+=g.i.length;}let out=null;
 if(nv){const P=new Float32Array(nv*3),N=new Float32Array(nv*3),S=kind===0?new Float32Array(nv*3):null,I=nv<65536?new Uint16Array(ni):new Uint32Array(ni),noms=[];let v=0,o=0;
  for(const g of list){const m=g.p.length/3;for(let j=0;j<m*3;j++){P[v*3+j]=g.p[j]/1000;N[v*3+j]=g.n[j]/127;}
   if(S)for(let j=0;j<m;j++)S.set(PBR[g.name]||PBR.black,(v+j)*3);
   for(let j=0;j<g.i.length;j++)I[o+j]=g.i[j]+v;noms.push([g.name,v,m]);v+=m;o+=g.i.length;}
  out={position:new T.BufferAttribute(P,3),normal:new T.BufferAttribute(N,3),pbr:S&&new T.BufferAttribute(S,3),index:new T.BufferAttribute(I,1),noms,couleurs:new Map()};}
 BASE.set(k,out);return out;}
/* géométrie à la couleur de la carrosserie ; gardée en mémoire. kind : 0 tôle, 1 feux, 2 vitres, 3 verres d'optiques */
function carGeo(id,part,color,kind){const b=carBase(id,part,kind),peinte=b&&b.noms.some(n=>n[0]==='paint'||n[0]==='paintDark');
 const k=[id,part,peinte?color:'',kind].join('|');if(CARGEO.has(k))return CARGEO.get(k);let out=null;
 if(b){const nv=b.position.count,K=new Uint16Array(nv*3),col=new T.Color();
  for(const[name,v0,m]of b.noms){col.set(name==='paint'||name==='paintDark'?color:FIXED[name]||FIXED.black);if(name==='paintDark')col.multiplyScalar(.5);
   const r=Math.round(col.r*65535),g=Math.round(col.g*65535),bl=Math.round(col.b*65535);for(let j=v0;j<v0+m;j++){K[j*3]=r;K[j*3+1]=g;K[j*3+2]=bl;}}
  out=new T.BufferGeometry();out.setAttribute('position',b.position);out.setAttribute('normal',b.normal);out.setAttribute('color',new T.BufferAttribute(K,3,true));if(b.pbr)out.setAttribute('pbr',b.pbr);out.setIndex(b.index);out.userData.shared=true;}
 CARGEO.set(k,out);return out;}
/* les maillages d'une pièce ; l'ombre est portée par le porteur d'ombre, pas par eux */
function maillesAuto(parent,id,part,color){const mat=[CARLIT,CARGLOW,CARGLASS,CARLENS];for(let kind=0;kind<4;kind++){const geo=carGeo(id,part,color,kind);if(geo){const me=new T.Mesh(geo,mat[kind]);if(kind>1)me.renderOrder=2;me.userData.ombre=true;parent.add(me);}}}
/* loin : modèle allégé seul (voitures garées, fondues ensuite dans le maillage du quartier) */
function blenderCar(g,v,def,color,loin){carMats();const m=G.MODELS[def.id];
 v.len=m.l;v.wid=m.w;v.roof=m.roof;v.seat={x:m.seat[0],y:m.seat[1],z:m.seat[2]};v.hidden=false;v.wheelR=m.r;
 if(loin){maillesAuto(g,def.id,'lod',color);return;}
 v.wheels=[];const fin=v.fin=new T.Group(),ln=v.loin=new T.Group();maillesAuto(fin,def.id,'body',color);
 for(const[x,y,z,front]of m.wheels){const pivot=new T.Group(),spin=new T.Group(),side=new T.Group();pivot.position.set(x,y,z);if(x<0)side.rotation.y=Math.PI;maillesAuto(side,def.id,'wheel',color);spin.add(side);pivot.add(spin);fin.add(pivot);v.wheels.push({pivot,spin,front:!!front});}
 maillesAuto(ln,def.id,'lod',color);
 const lod=new T.LOD(),q=G.qualite.niveau;lod.addLevel(fin,0);lod.addLevel(ln,q==='high'?40:q==='mid'?28:20,.08);g.add(lod);
 const o=new T.Mesh(carGeo(def.id,'lod',color,0),CAROMBRE);o.userData.ombre=true;o.castShadow=true;g.add(o);}
/* les roues tournent avec la vitesse ; celles de devant braquent */
function roll(v,speed,steer,dt){if(!v.wheels)return;for(const w of v.wheels){w.spin.rotation.x=(w.spin.rotation.x+speed/v.wheelR*dt)%(Math.PI*2);if(w.front)w.pivot.rotation.y+=(-steer*.45-w.pivot.rotation.y)*Math.min(1,dt*10);}}

/* reflets : ceux de la ville s'il y en a, sinon le décor peint ; la nuit, la tôle reflète moins */
function ambient(night){if(!CARLIT)return;const env=G.game&&G.game.scene&&G.game.scene.environment?null:CARENV;
 for(const m of[CARLIT,CARGLASS,CARLENS]){if(m.envMap!==env){m.envMap=env;m.needsUpdate=true;}}
 CARLIT.envMapIntensity=1.15-.8*night;CARGLASS.envMapIntensity=1.6-1.1*night;CARLENS.envMapIntensity=1.6-1.1*night;}

function makeVehicle(def,color,loin){mats();const g=new T.Group(),B=new (W().Builder)(),N=new (W().Builder)();const col=C(color||def.color),dark=col.clone().multiplyScalar(.55),glass=C('#1c2b45'),black=C('#14151c');
 const v={def,group:g,seat:null,len:2,wid:1};
 const lamp=(x,y,z,w,h,c)=>N.geo(box(),M(x,y,z,w,h,.06),C(c));
 const modele=def.type==='car'&&G.MODELS&&G.MODELS[def.id];
 if(modele)blenderCar(g,v,def,color||def.color,loin);
 else if(def.type==='car'){const s=def.shape||{l:4.2,w:1.85,h:.7,cab:[-.3,2.1,.65]},L=s.l/2,w=s.w/2,y0=s.big?.55:.34,y1=y0+s.h;v.len=s.l;v.wid=s.w;
  frustum(B,w*.96,-L*.98,L*.98,y0-.08,w,-L,L,y0+s.h*.5,col);frustum(B,w,-L,L,y0+s.h*.5,w*.93,-L*.97,L*.93,y1,col);
  const[cz,cl,ch]=s.cab,cb=cz-cl/2,cf=cz+cl/2;frustum(B,w*.9,cb,cf,y1-.02,w*.74,cb+cl*(def.id==='cargo'?.02:.14),cf-cl*.27,y1+ch,glass);
  frustum(B,w*.75,cb+cl*.14,cf-cl*.27,y1+ch,w*.7,cb+cl*.18,cf-cl*.32,y1+ch+.09,col);
  for(const sx of[-1,1]){B.geo(box(),M(sx*w*.83,y1+ch*.5,cz-cl*.06,.08,ch,.12),col);B.geo(box(),M(sx*(w+.08),y1+.08,cf-.2,.2,.13,.16),dark);B.geo(box(),M(sx*(w+.005),y0+s.h*.62,cz-.2,.02,.05,.22),C('#e9ecf5'));B.geo(box(),M(sx*(w+.004),y0+s.h*.3,cz+.05,.015,s.h*.9,.02),dark);}
  B.geo(box(),M(0,y0+.02,L+.02,s.w*.9,.18,.12),black);B.geo(box(),M(0,y0+.02,-L-.02,s.w*.9,.18,.12),black);B.geo(box(),M(0,y0+s.h*.55,L+.02,s.w*.4,.16,.05),black);B.geo(box(),M(0,y0+.22,-L-.09,.52,.13,.02),C('#f4f4f8'));
  for(const sx of[-1,1]){lamp(sx*w*.68,y0+s.h*.7,L*.985,s.w*.2,.13,'#fff6d0');lamp(sx*w*.66,y0+s.h*.72,-L*.985,s.w*.24,.12,'#ff2f4f');}
  if(s.spoiler){B.geo(box(),M(0,y1+.3,-L+.28,s.w*.95,.07,.38),black);for(const sx of[-1,1])B.geo(box(),M(sx*w*.6,y1+.14,-L+.28,.08,.3,.12),black);}
  if(s.neon){for(const sx of[-1,1])N.geo(box(),M(sx*w*.96,y0-.08,0,.05,.05,s.l*.78),C('#23e6ff'));N.geo(box(),M(0,y1+.03,L*.6,.06,.02,s.l*.3),C('#23e6ff'));}
  const r=s.big?.52:.37;for(const sx of[-1,1])for(const z of[L-.85,-L+.85]){wheel(B,sx*(w-.08),r,z,r,.3);B.geo(geo('arch',()=>new T.TorusGeometry(.5,.07,5,12,Math.PI)),M(sx*(w+.01),r,z,r*2.45,r*2.45,1.4,Math.PI/2),black);}
  v.seat={x:0,y:y0,z:cz};v.hidden=true;}
 else{carMats();G.legers(g,v,def,color||def.color,[CARLIT,CARGLOW,CARGLASS]);}
 /* police et taxi : bandes découpées dans la tôle du modèle, rampe ou lumineux posé sur le toit */
 const haut=modele?modele.gyro||modele.roof:0;
 for(const k of['police','taxi'])if(def[k]&&modele&&modele[k]&&!loin)for(const p of[v.fin,v.loin])maillesAuto(p,def.id,k,color||def.color);
 if(def.police){const ry=haut?haut+.04:1.62;B.geo(box(),M(0,ry,-.2,1,.07,.3),black);N.geo(box(),M(-.3,ry+.08,-.2,.38,.12,.24),C('#2a7bff'));N.geo(box(),M(.3,ry+.08,-.2,.38,.12,.24),C('#ff2f4f'));if(!modele)for(const sx of[-1,1])B.geo(box(),M(sx*(v.wid/2+.014),.72,-.05,.016,.24,1.75),C('#2a5bd0'));}
 if(def.taxi){N.geo(box(),M(0,haut?haut+.11:1.72,-.2,.6,.22,.24),C('#fff2a0'));if(!modele)for(const sx of[-1,1])for(let i=0;i<7;i++)B.geo(box(),M(sx*(v.wid/2+.014),.76,-.95+i*.3,.016,.14,.15),C(i%2?'#14151c':'#ffffff'));}
 if(B.p.length)g.add(mesh(B));if(N.p.length)g.add(new T.Mesh(N.build(),NEON));
 if(def.type!=='boat')g.add(shadow(v.wid*1.5,v.len*1.25));
 v.dispose=()=>{g.traverse(o=>{if(o.geometry&&o.geometry!==shadowGeo&&!o.geometry.userData.shared)o.geometry.dispose();});if(g.parent)g.parent.remove(g);};
 return v;}

/* personnages et véhicules posés sur le terrain à l'affichage (relief.js) ; les véhicules prennent la pente */
G.CUIRS=CUIRS;
G.chars={make:look=>{const c=makeChar(look);G.relief.suivre(c.group);return c;},random:randomLook,DEF,shadow};
G.vehicles={make:(def,color,loin)=>{const v=makeVehicle(def,color,loin);G.relief.suivre(v.group,true);return v;},frustum,roll,ambient};
})();
