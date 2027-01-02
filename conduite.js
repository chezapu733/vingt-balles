/* Physique des véhicules : adhérence, dérapage, chocs, bateaux.
   Unités : mètres, secondes. Avant = (sin a, cos a) ; « vl » = vitesse vers la gauche ; volant positif = droite (le cap diminue). */
'use strict';
G.phys=(()=>{
const W=()=>G.world,STEP=1/90;
function reset(c){c.yawRate=0;c.slide=0;c.brk=0;c.revT=0;c.touch=0;c.beta=0;c.aLong=0;c.aLat=0;c.kvx=c.kvz=c.kr=0;}

/* adhérence du sol : route, trottoir, herbe, sable, pluie */
function surface(x,z){const w=W(),C=G.carte,c=C.sol(x,z);let k=1,kind='route';
 if(c===C.SOL.herbe){k=.72;kind='herbe';}else if(c===C.SOL.rail)k=.82;else if(c!==C.SOL.route)k=.95;
 if(w.weather==='pluie')k*=.78;return{k,kind};}
/* un bateau reste à flot sous les ponts ; le reste du monde y est au sec */
const mouille=(bateau,x,z)=>bateau?W().eauBateau(x,z):W().isWater(x,z);

/* ---------- un véhicule terrestre : un pas ---------- */
function land(c,inp,h){const d=c.def,sf=inp.sf,st=inp.st,th=inp.th,vmax=inp.vmax;
 let fx=Math.sin(c.ang),fz=Math.cos(c.ang),vf=c.vx*fx+c.vz*fz,vl=c.vx*fz-c.vz*fx;const vf0=vf;
 /* accélérateur, frein, frein moteur */
 const braking=inp.brake&&vf>.5;c.brk=braking?Math.min(1,c.brk+h/.15):0;
 if(th>0){if(vf<-.5)vf=Math.min(0,vf+11*th*h);
  else{const u=clamp(vf/vmax,0,1);vf+=Math.min(12,d.acc*.8)*(1-u*u)*th*(sf.kind==='route'?1:.82)*h;}c.revT=0;}
 else if(th<0){if(vf>.5){vf=Math.max(0,vf+th*(10+d.grip*.14)*c.brk*Math.sqrt(sf.k)*h);c.revT=0;}
  else{c.revT+=h;if(c.revT>.22||vf<-.3)vf=Math.max(-Math.min(9,vmax*.3),vf+th*d.acc*.55*h);else vf=Math.max(0,vf+th*10*h);}}
 else{c.revT=0;const dec=(.8+.0012*vf*vf+(d.type==='car'?0:.3))*h;vf=Math.abs(vf)<=dec?0:vf-Math.sign(vf)*dec;}
 if(sf.k<.75&&sf.kind!=='route')vf*=Math.exp(-.12*h);
 vf=clamp(vf,-vmax*.3,vmax);
 const sp=Math.hypot(vf,vl),grip=d.grip*sf.k;
 const beta=sp>1.5?Math.atan2(vl,Math.abs(vf)):0;
 /* entrée en glisse, sans bouton : coup de frein en braquant, plein gaz sur une propulsion, ou glisse naturelle */
 if(d.type==='car'&&vf>10){const hard=Math.abs(st)>.55;
  if(hard&&inp.brake&&vf>11.5)c.slide=1;
  else if(d.power&&Math.abs(st)>.75&&th>.9&&vf<vmax*.75)c.slide=Math.min(1,c.slide+h*(sf.k<.9?5:2.6));
  else if(Math.abs(beta)>.24)c.slide=1;}
 if(c.slide>0){const counter=Math.abs(st)>.15&&Math.abs(beta)>.08&&Math.sign(st)!==Math.sign(beta);
  if(counter)c.slide-=h*3;else if(Math.abs(st)<.25)c.slide-=h*2.2;else if(th<=0&&!inp.brake&&Math.abs(beta)<.17)c.slide-=h*1.6;else if(th>0&&!d.power&&!inp.brake)c.slide-=h*.45;
  if(vf<7)c.slide-=h*4;c.slide=clamp(c.slide,0,1);}
 const sl=c.slide;
 /* direction : rayon mini à basse vitesse, puis limitée par l'adhérence */
 const av=Math.abs(vf),rmin=11/d.turn,lim=Math.min(av/rmin,grip*1.06/Math.max(av,1));
 let rt=-st*lim*Math.sign(vf);
 if(sl>0){const om=grip*.82/Math.max(sp,6),bm=.56*(sf.k<.9?1.12:1);
  /* assistance au contre-braquage : le nez vise un angle de glisse donné par le volant */
  const drift=-st*om+3.6*(-st*bm+beta);rt=lerp(rt,clamp(drift,-2.6,2.6),sl);}
 const kr=d.type==='car'?(d.mass>2000?7.5:10):13;
 c.yawRate+=(rt-c.yawRate)*(1-Math.exp(-kr*h));
 if(av<.05&&!c.touch)c.yawRate=0;
 /* on tourne la caisse, PUIS on redécompose la vitesse : c'est de là que vient le dérapage */
 c.ang=wrap(c.ang+c.yawRate*h);
 const vx=fx*vf+fz*vl,vz=fz*vf-fx*vl;fx=Math.sin(c.ang);fz=Math.cos(c.ang);vf=vx*fx+vz*fz;vl=vx*fz-vz*fx;
 const kl=lerp(11,2.6,sl),max=grip*lerp(1,.58,sl)*h;
 vl-=clamp(vl*Math.min(1,kl*h),-max,max);
 /* garde-fou : jamais de tête-à-queue complet */
 const s2=Math.hypot(vf,vl);if(s2>5&&vf>0){const b=Math.atan2(vl,vf);if(Math.abs(b)>.8){const lb=.8*Math.sign(b);vf=Math.cos(lb)*s2;vl=Math.sin(lb)*s2;}}
 c.vx=fx*vf+fz*vl;c.vz=fz*vf-fx*vl;
 if(!th&&Math.hypot(c.vx,c.vz)<.35){c.vx=c.vz=0;}
 c.beta=s2>3?Math.atan2(vl,Math.abs(vf)):0;
 c.aLong+=((vf-vf0)/h-c.aLong)*Math.min(1,h*8);c.aLat+=(c.yawRate*vf-c.aLat)*Math.min(1,h*8);
 c.x+=c.vx*h;c.z+=c.vz*h;}

/* murs : rebond, glissade le long de la paroi, cap qui suit */
function walls(c,inp,h,res){const r=Math.min(1.05,c.v.wid/2+.05),off=Math.max(0,c.v.len/2-r);let px=0,pz=0,hit=false;
 for(const k of off>1.1?[off,0,-off]:[off,-off]){const ox=c.x+Math.sin(c.ang)*k,oz=c.z+Math.cos(c.ang)*k,q={x:ox,z:oz};
  if(W().collide(q,r,0)){const dx=q.x-ox,dz=q.z-oz;c.x+=dx;c.z+=dz;px+=dx;pz+=dz;hit=true;}}
 const l=Math.hypot(px,pz);
 if(!hit||l<1e-6){c.touch=Math.max(0,c.touch-h);return;}
 const nx=px/l,nz=pz/l,vn=c.vx*nx+c.vz*nz,fresh=c.touch<=0;let imp=0;c.touch=.18;
 if(vn<0){imp=-vn;const e=imp>3?.28:0;c.vx-=(1+e)*vn*nx;c.vz-=(1+e)*vn*nz;
  const tn=c.vx*nx+c.vz*nz,tx=c.vx-tn*nx,tz=c.vz-tn*nz,f=fresh&&imp>1.5?Math.min(.25,imp*.012):1-Math.exp(-.5*h);c.vx-=tx*f;c.vz-=tz*f;
  if(imp>res.impact){res.impact=imp;res.ix=c.x-nx*r;res.iz=c.z-nz*r;}}
 /* le nez (ou l'arrière) se remet dans l'axe de la paroi */
 let tx=-nz,tz=nx;const fx=Math.sin(c.ang),fz=Math.cos(c.ang);if(fx*tx+fz*tz<0){tx=-tx;tz=-tz;}
 const diff=wrap(Math.atan2(tx,tz)-c.ang);
 if(Math.abs(diff)<1.25){if(imp>1){c.ang=wrap(c.ang+diff*Math.min(1,imp/20));c.yawRate*=.5;c.slide=0;}if(Math.abs(inp.th)>.2)c.ang=wrap(c.ang+clamp(diff,-2.4*h,2.4*h));}
 else if(Math.abs(inp.th)>.2&&Math.abs(inp.st)>.2&&Math.hypot(c.vx,c.vz)<4){c.ang=wrap(c.ang-inp.st*1.3*h*Math.sign(inp.th));}}

/* aucun des cercles du véhicule n'est entré dans un mur */
function auSec(c){const r=Math.min(1.05,c.v.wid/2+.05),off=Math.max(0,c.v.len/2-r),fx=Math.sin(c.ang),fz=Math.cos(c.ang);
 for(const k of off>1.1?[off,0,-off]:[off,-off])if(!W().libre(c.x+fx*k,c.z+fz*k,r*.55,0))return false;return true;}
/* un pas qui ferait entrer dans un mur est annulé : d'abord la rotation, sinon tout */
function retenir(c,x,z,a,res){if(auSec(c))return;const nx=c.x,nz=c.z,na=c.ang;c.ang=a;if(auSec(c)){c.yawRate=0;return;}
 c.x=x;c.z=z;c.ang=na;if(!auSec(c))c.ang=a;const v=Math.hypot(c.vx,c.vz);if(v>res.impact){res.impact=v;res.ix=nx;res.iz=nz;}c.vx*=-.15;c.vz*=-.15;c.yawRate=0;c.slide=0;}

/* ---------- bateau : inertie, dérive, jamais coincé ---------- */
const HULL=[[1,0],[-1,0],[0,1],[0,-1],[.55,.75],[.55,-.75],[-.85,.9],[-.85,-.9]];
function dryPoints(c,x,z,ang){const L=c.v.len/2,w=c.v.wid/2,fx=Math.sin(ang),fz=Math.cos(ang),out=[];for(const[a,b]of HULL){const px=x+fx*a*L+fz*b*w,pz=z+fz*a*L-fx*b*w;if(!W().eauBateau(px,pz))out.push([px,pz]);}return out;}
function toWater(x,z,rad){let sx=0,sz=0,n=0;for(let i=0;i<16;i++){const a=i*Math.PI/8;if(W().eauBateau(x+Math.cos(a)*rad,z+Math.sin(a)*rad)){sx+=Math.cos(a);sz+=Math.sin(a);n++;}}
 const l=Math.hypot(sx,sz);return n&&l>.01?[sx/l,sz/l]:null;}
function boat(c,inp,h,res){const d=c.def,st=inp.st,th=inp.th,vmax=inp.vmax;
 let fx=Math.sin(c.ang),fz=Math.cos(c.ang),vf=c.vx*fx+c.vz*fz,vl=c.vx*fz-c.vz*fx;const vf0=vf;
 if(th>0){const u=clamp(vf/vmax,0,1);vf+=d.acc*(vf<-.5?1.3:1-u*u)*th*h;}else if(th<0)vf+=th*(vf>.5?4.5:d.acc*.65)*h;
 vf-=vf*(th?.03:.32)*h;vf=clamp(vf,-vmax*.3,vmax);vl*=Math.exp(-1.35*h);
 const av=Math.abs(vf),auth=Math.max(.22,clamp((av+Math.abs(th)*3)/7,0,1));
 const rt=-st*d.turn*.62*auth*(1-.3*clamp(av/vmax,0,1))*(vf<-.4?-1:1);
 c.yawRate+=(rt-c.yawRate)*(1-Math.exp(-2.2*h));
 const na=wrap(c.ang+c.yawRate*h);
 /* la coque ne tourne pas dans la berge */
 if(dryPoints(c,c.x,c.z,na).length<=dryPoints(c,c.x,c.z,c.ang).length)c.ang=na;else c.yawRate*=-.2;
 const vx=fx*vf+fz*vl,vz=fz*vf-fx*vl;c.vx=vx;c.vz=vz;c.x+=vx*h;c.z+=vz*h;
 /* à terre : la coque est repoussée vers l'eau, seule la vitesse vers la berge est annulée */
 let dry=dryPoints(c,c.x,c.z,c.ang);
 if(dry.length){let sx=0,sz=0;for(const[px,pz]of dry){sx+=c.x-px;sz+=c.z-pz;}const l=Math.hypot(sx,sz);let n=l>.05?[sx/l,sz/l]:null;
  if(!n)n=toWater(c.x,c.z,c.v.len/2+1.5)||[-fx,-fz];
  const first=dry[0];
  for(let i=0;i<6&&dry.length;i++){c.x+=n[0]*.12;c.z+=n[1]*.12;dry=dryPoints(c,c.x,c.z,c.ang);}
  const vn=c.vx*n[0]+c.vz*n[1];if(vn<0){c.vx-=1.3*vn*n[0];c.vz-=1.3*vn*n[1];if(-vn>res.impact){res.impact=-vn;res.ix=first[0];res.iz=first[1];}}}
 /* cas extrême : posé sur la terre, on le ramène à l'eau la plus proche */
 if(!W().eauBateau(c.x,c.z))for(let r=1;r<30;r++){const n=toWater(c.x,c.z,r);if(n){c.x+=n[0]*Math.min(r,6*h*r);c.z+=n[1]*Math.min(r,6*h*r);break;}}
 c.beta=Math.hypot(c.vx,c.vz)>3?Math.atan2(vl,Math.abs(vf)):0;
 c.aLong+=((vf-vf0)/h-c.aLong)*Math.min(1,h*8);c.aLat+=(c.yawRate*vf-c.aLat)*Math.min(1,h*8);}

/* ---------- véhicules entre eux : impulsion selon les masses ---------- */
const circles=c=>{const r=Math.min(1.05,c.v.wid/2+.05),off=Math.max(0,c.v.len/2-r),fx=Math.sin(c.ang),fz=Math.cos(c.ang);return{r,p:(off>1.1?[off,0,-off]:[off,-off]).map(k=>[c.x+fx*k,c.z+fz*k])};};
function cars(c,list,res){const isBoat=c.def.type==='boat';
 for(const o of list){if(o===c||(o.def.type==='boat')!==isBoat)continue;if(dist(o.x,o.z,c.x,c.z)>(c.v.len+o.v.len)/2+.8)continue;
  const A=circles(c),B=circles(o),min=A.r+B.r;let pen=0,nx=0,nz=0,cx=0,cz=0;
  for(const a of A.p)for(const b of B.p){const dx=a[0]-b[0],dz=a[1]-b[1],l=Math.hypot(dx,dz);if(l<min&&min-l>pen&&l>.01){pen=min-l;nx=dx/l;nz=dz/l;cx=(a[0]+b[0])/2;cz=(a[1]+b[1])/2;}}
  if(!pen)continue;
  const m1=c.def.mass||1200,m2=o.def.mass||1200,s1=m2/(m1+m2),ox=o.x-nx*pen*(1-s1),oz=o.z-nz*pen*(1-s1);
  c.x+=nx*pen*s1;c.z+=nz*pen*s1;if(mouille(isBoat,ox,oz)===isBoat&&(isBoat||W().libre(ox,oz,.55,0))){o.x=ox;o.z=oz;}else{c.x+=nx*pen*(1-s1);c.z+=nz*pen*(1-s1);}
  const ovx=Math.sin(o.ang)*o.speed+(o.kvx||0),ovz=Math.cos(o.ang)*o.speed+(o.kvz||0),vn=(c.vx-ovx)*nx+(c.vz-ovz)*nz,speed=Math.hypot(c.vx,c.vz);
  let closing=0;if(vn<0){closing=-vn;const j=-1.22*vn/(1/m1+1/m2);c.vx+=nx*j/m1;c.vz+=nz*j/m1;
   o.kvx=(o.kvx||0)-nx*j/m2;o.kvz=(o.kvz||0)-nz*j/m2;o.speed*=1-Math.min(.6,closing*.04);
   const lx=cx-o.x,lz=cz-o.z;o.kr=clamp((o.kr||0)+(lz*-nx-lx*-nz)*j/m2*.16,-3,3);
   const mx=cx-c.x,mz=cz-c.z;c.yawRate=clamp((c.yawRate||0)+(mz*nx-mx*nz)*j/m1*.06,-2.5,2.5);}
  res.hits.push({o,closing,speed,x:cx,z:cz});}}
/* les véhicules percutés partent en glissade puis s'arrêtent */
function coast(o,dt){if(!o.kvx&&!o.kvz&&!o.kr)return;const w=W(),boat=o.def.type==='boat';let x=o.x+(o.kvx||0)*dt,z=o.z+(o.kvz||0)*dt;
 if(mouille(boat,x,z)===boat){if(!boat){const q={x,z};if(w.collide(q,o.v.wid/2,0,o)){x=q.x;z=q.z;o.kvx*=.3;o.kvz*=.3;}}o.x=clamp(x,3,w.SIZE-3);o.z=clamp(z,3,w.SIZE-3);}else o.kvx=o.kvz=0;
 o.ang=wrap(o.ang+(o.kr||0)*dt);const f=Math.exp(-(boat?1.2:3.2)*dt);o.kvx=(o.kvx||0)*f;o.kvz=(o.kvz||0)*f;o.kr=(o.kr||0)*Math.exp(-4*dt);
 if(Math.abs(o.kvx)+Math.abs(o.kvz)<.15)o.kvx=o.kvz=0;if(Math.abs(o.kr)<.03)o.kr=0;}

/* un pas complet, découpé pour ne jamais traverser un mur */
function step(c,input,list,dt){if(c.yawRate===undefined)reset(c);
 const res={impact:0,ix:c.x,iz:c.z,hits:[],surf:null},isBoat=c.def.type==='boat';
 if(!isBoat)res.surf=surface(c.x,c.z);
 const inp={th:input.th,st:clamp(input.st,-1,1),brake:input.brake,vmax:input.vmax,sf:res.surf};
 const v=Math.hypot(c.vx,c.vz),n=Math.max(1,Math.ceil(Math.max(dt/STEP,v*dt/.6))),h=dt/n,S=W().SIZE;
 for(let i=0;i<n;i++){if(isBoat)boat(c,inp,h,res);else{const x=c.x,z=c.z,a=c.ang,ok=auSec(c);land(c,inp,h);walls(c,inp,h,res);if(ok)retenir(c,x,z,a,res);}
  if(c.x<3||c.x>S-3){c.x=clamp(c.x,3,S-3);c.vx=0;}if(c.z<3||c.z>S-3){c.z=clamp(c.z,3,S-3);c.vz=0;}}
 const x=c.x,z=c.z,a=c.ang,ok=!isBoat&&auSec(c);cars(c,list,res);if(ok)retenir(c,x,z,a,res);
 res.vf=c.vx*Math.sin(c.ang)+c.vz*Math.cos(c.ang);return res;}
return{step,coast,reset,surface};
})();
