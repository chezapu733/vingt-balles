/* La vie de certains coins de Chambéry : le parc du Verney, la place des Halles, les coteaux (activités sur place) */
'use strict';
G.events=(()=>{
const T=THREE,GM=()=>G.game,W=()=>G.world;
const R=(a,b)=>a+Math.random()*(b-a);
/* spots : [geste, herbe seulement] ; les promeneurs viennent de foule.js */
const ZONES={
 verney:{c:'verney',r:130,n:9,herbe:true,spots:['sitfloor','film','stretch','dance','pushup','cheer']},
 halles:{c:'halles',r:80,n:7,spots:['talk','cross','phone','talk','radio']},
 saintleger:{c:'saintleger',r:60,n:6,spots:['talk','cross','phone','film','cheer']}
};
const where=(x,z)=>{for(const k in ZONES){const Z=ZONES[k],c=G.carte.PT[Z.c];if(dist(x,z,c[0],c[1])<Z.r+50)return k;}return null;};
let t=0;
function free(x,z){if(W().isWater(x,z))return false;const q={x,z};W().collide(q,.5,0);return Math.hypot(q.x-x,q.z-z)<.05;}
/* un point de la zone, ni trop près ni trop loin du joueur */
function around(P,Z){const c=G.carte.PT[Z.c],C=G.carte;for(let k=0;k<20;k++){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*Z.r,x=c[0]+Math.cos(a)*r,z=c[1]+Math.sin(a)*r,s=C.sol(x,z);
  if((Z.herbe?s!==C.SOL.herbe:s!==C.SOL.pieton&&s!==C.SOL.cour&&s!==C.SOL.trottoir)||dist(x,z,P.x,P.z)<10||!free(x,z))continue;return[x,z];}return null;}
function addLife(name,Z){const g=GM(),p=around(g.P,Z);if(!p)return;
 const n=g.addPed(p[0],p[1],{state:'pause'});n.pose=pick(Z.spots);n.t=R(40,90);n.life=name;}
function update(dt){const g=GM(),P=g.P;t-=dt;if(t>0)return;t=.3;
 /* on range ce qui est loin */
 for(const n of[...g.peds])if(n.life&&dist(n.x,n.z,P.x,P.z)>110)g.removePed(n);
 const name=where(P.x,P.z);if(!name)return;const Z=ZONES[name],low=G.save.quality==='low',night=W().night>.6;
 if(g.peds.filter(n=>n.life===name).length<Math.round(Z.n*(low?.6:1)*(night?.5:1)))addLife(name,Z);}
return{update,where};
})();
