/* La vie des quartiers hors du centre : plage, collines, port et marina (passants, véhicules, activités) */
'use strict';
G.events=(()=>{
const T=THREE,GM=()=>G.game,W=()=>G.world;
const R=(a,b)=>a+Math.random()*(b-a);
/* area : où l'on est ; walk : rectangles de balade ; spots : activités sur place ; car : véhicules du lieu */
const ZONES={
 plage:{area:[20,1470,1325,1462],walk:[[1346,1350],[1446,1456]],
  spots:[['sitfloor',1352,1440],['dance',1360,1430],['cheer',1352,1440],['sitfloor',1380,1455],['pushup',1400,1450],['film',1445,1458]],car:'boat',sea:(x)=>[clamp(x+R(-90,90),40,1400),R(1495,1545),Math.PI/2*(Math.random()<.5?1:-1)]},
 collines:{area:[20,1560,20,292],walk:[[119,123],[137,141]],
  spots:[['sitfloor',102,114],['film',102,114],['stretch',120,140],['sitfloor',120,140]],car:'road'},
 port:{area:[1372,1476,860,1340],walk:[[880,900],[1290,1320]],xs:[1392,1456],
  spots:[['cross',900,1300],['talk',900,1300],['radio',900,1300],['phone',900,1300],['cross',900,1300]],car:'van'}
};
const where=(x,z)=>{for(const k in ZONES){const a=ZONES[k].area;if(x>a[0]&&x<a[1]&&z>a[2]&&z<a[3])return k;}return null;};
let t=0;
function free(x,z){if(W().isWater(x,z))return false;const q={x,z};W().collide(q,.5,0);return Math.hypot(q.x-x,q.z-z)<.05;}
/* un point autour du joueur, dans la zone, ni trop près ni trop loin */
function around(P,z0,z1,x0,x1){for(let k=0;k<14;k++){const x=clamp(P.x+R(-55,55),x0,x1),z=clamp(R(z0,z1),P.z-60,P.z+60);if(z<z0||z>z1)continue;const d=dist(x,z,P.x,P.z);if(d>10&&free(x,z))return[x,z];}return null;}
function addLife(name,Z){const g=GM(),P=g.P,a=Z.area,x0=Z.xs?Z.xs[0]:a[0]+10,x1=Z.xs?Z.xs[1]:a[1]-10;
 if(Math.random()<.5){/* promeneurs et joggeurs */const bz=Z.walk,p=around(P,Math.min(bz[0][0],bz[0][1]),bz[1][1],x0,x1);if(!p)return;
  let rect;if(name==='port')rect={x0:p[0]-6,x1:p[0]+6,z0:p[1]-14,z1:p[1]+14};else rect={x0:p[0]-22,x1:p[0]+22,z0:bz[0][0],z1:bz[1][1]};
  const jog=name!=='port'&&Math.random()<.35,n=g.addPed(rect.x0,p[1],{rect,speed:jog?3.8:1.2+Math.random()*.4,look:name==='port'?Object.assign(G.chars.random(),{outfit:'work'}):null});n.x=p[0];n.leg=Math.floor(Math.random()*4);n.life=name;return;}
 const s=pick(Z.spots),p=around(P,s[1],s[2],x0,x1);if(!p)return;
 const n=g.addPed(p[0],p[1],{state:'pause',look:name==='port'?Object.assign(G.chars.random(),{outfit:'work'}):null});n.pose=s[0];n.t=R(40,90);n.life=name;
 if(s[0]==='sitfloor'&&name==='plage'){const m=new T.Mesh(towel(),towelMat());m.rotation.x=-Math.PI/2;m.position.y=.09;n.ch.group.add(m);}}
let tg,tm=[];
const towel=()=>tg||(tg=new T.PlaneGeometry(1.3,2.1));
const towelMat=()=>{if(!tm.length)tm=['#ff4fa3','#23c4d8','#ffb000','#f2f3f8'].map(c=>new T.MeshLambertMaterial({color:c}));const m=pick(tm);return m;};
/* bateaux au large, fourgon sur le quai, 4x4 sur la route des collines */
function addRide(name,Z){const g=GM(),P=g.P;let c;
 if(Z.car==='road'){const nodes=W().nodes,north=nodes.length-2,nw=nodes.length-1,edges=[[north,nw],[nw,north],[north,4],[nw,1]];const[i,j]=pick(edges),A=nodes[i],B=nodes[j],u=R(.1,.9),x=lerp(A.x,B.x,u),z=lerp(A.z,B.z,u);if(dist(x,z,P.x,P.z)<45)return;
  c=g.addCar('bison',x,z,Math.atan2(B.x-A.x,B.z-A.z),{kind:'traffic',color:pick(['#3f6b46','#ff8a3d','#e9e9ee'])});c.from=i;c.to=j;}
 else if(Z.car==='boat'||(name==='port'&&Math.random()<.6)){let x,z,a;if(Z.sea){[x,z,a]=Z.sea(P.x);}else{x=R(1505,1570);z=clamp(P.z+R(-90,90),900,1320);a=Math.random()<.5?0:Math.PI;}if(dist(x,z,P.x,P.z)<30)return;
  c=g.addCar(Math.random()<.25?'eclair':'tetard',x,z,a,{kind:'ambient',color:pick(['#e8313f','#2f6bff','#19b37a','#ffb000','#f2f3f8'])});c.cruise=R(4,9);}
 else{const x=1424,z=clamp(P.z+(Math.random()<.5?-55:55),905,1295);c=g.addCar('cargo',x,z,z<P.z?0:Math.PI,{kind:'ambient',color:'#ffb000'});c.cruise=R(4,6);}
 const ch=G.chars.make(G.chars.random());g.seat(c,ch);c.driver=ch;c.life=name;}
function ride(c,dt){const g=GM(),P=g.P,boat=c.def.type==='boat',f=[Math.sin(c.ang),Math.cos(c.ang)];
 const nx=c.x+f[0]*c.cruise*dt,nz=c.z+f[1]*c.cruise*dt,ax=c.x+f[0]*9,az=c.z+f[1]*9;
 const out=boat?!W().isWater(ax,az)||ax<30||ax>1585||az>1590||az<890:az<900||az>1300;
 const blocked=!out&&dist(ax,az,P.x,P.z)<(boat?9:8);
 if(out){c.ang=wrap(c.ang+Math.PI);c.speed=0;return;}
 c.speed=blocked?0:c.cruise;if(!blocked){c.x=nx;c.z=nz;}}
function update(dt){const g=GM(),P=g.P;
 for(const c of g.cars)if(c.kind==='ambient')ride(c,dt);
 t-=dt;if(t>0)return;t=.3;
 /* on range ce qui est loin */
 for(const n of[...g.peds])if(n.life&&dist(n.x,n.z,P.x,P.z)>110)g.removePed(n);
 for(const c of[...g.cars])if(c.life&&(c.kind==='ambient'||c.kind==='traffic')&&dist(c.x,c.z,P.x,P.z)>170)g.removeCar(c);
 const name=where(P.x,P.z);if(!name)return;const Z=ZONES[name],low=G.save.quality==='low',night=W().night>.6;
 const want=Math.round((name==='collines'?7:10)*(low?.6:1)*(night?.6:1));
 if(g.peds.filter(n=>n.life===name).length<want)addLife(name,Z);
 if(g.cars.filter(c=>c.life===name&&c.kind!=='player').length<(low?1:name==='port'?3:2))addRide(name,Z);}
return{update,where};
})();
