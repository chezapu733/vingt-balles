/* La Combine : intérieurs des locaux (scène à part, hors de la ville), placement sur grille au doigt, machines */
'use strict';
G.laboInt=(()=>{
const T=THREE,S=()=>G.save,GM=()=>G.game,ui=()=>G.ui,LB=()=>G.labo;
const C=1.6,WALL=2.5;
let renderer=null,mainScene=null,scene=null,cam=null,room=null,id='',me=null,editing=false,sel=0,drag=null,down=null,hl=null,grid=null,group=null,last=0,hudT=0,live=null,mixLot=null;
const P={x:0,z:0,a:Math.PI},models=new Map(),geos=new Map(),mats=new Map();
const local=()=>LB().L().own[id];
const spec=()=>LB().LOCALS[id];
const W=()=>spec().w*C,D=()=>spec().d*C;
const doorCol=()=>Math.floor(spec().w/2);
const cx=x=>-W()/2+x*C,cz=y=>-D()/2+y*C;

/* le rendu passe par la scène de la pièce tant qu'on est dedans : main.js n'a rien à savoir */
function attach(r,sc){mainScene=sc;if(renderer===r)return;renderer=r;const draw=r.render;r.render=function(s,c){if(room&&s===mainScene){frame();return draw.call(this,scene,cam);}return draw.call(this,s,c);};}

/* ---------- briques ---------- */
const geo=(k,make)=>{let g=geos.get(k);if(!g){g=make();geos.set(k,g);}return g;};
const mat=(color,o)=>{const k=color+JSON.stringify(o||0);let m=mats.get(k);if(!m){const a=Object.assign({color},o),basic=a.basic;delete a.basic;m=basic?new T.MeshBasicMaterial(a):new T.MeshLambertMaterial(a);mats.set(k,m);}return m;};
function add(g,gm,m,x,y,z){const o=new T.Mesh(gm,m);o.position.set(x||0,y||0,z||0);g.add(o);return o;}
const box=(g,w,h,d,color,x,y,z,o)=>add(g,geo('b'+w+','+h+','+d,()=>new T.BoxGeometry(w,h,d)),mat(color,o),x,y,z);
const cyl=(g,r0,r1,h,color,x,y,z,o,n)=>add(g,geo('c'+r0+','+r1+','+h+','+(n||16),()=>new T.CylinderGeometry(r0,r1,h,n||16)),mat(color,o),x,y,z);
const ball=(g,r,color,x,y,z,o)=>add(g,geo('s'+r,()=>new T.SphereGeometry(r,14,10)),mat(color,o),x,y,z);
const RING=['#23e6ff','#ffd166','#ff2fa0'];

/* chaque machine : un groupe centré sur ses cases, plus une petite animation */
function model(it){const g=new T.Group(),lv=it.lv,ring=RING[lv-1];let anim=null;
 switch(it.type){
  case'couveuse':{cyl(g,.56,.64,.55,'#8d96ad',0,.28,0);cyl(g,.6,.6,.09,ring,0,.57,0,{basic:1});cyl(g,.46,.46,.06,'#3a4056',0,.64,0);
   const eggs=[];for(let i=0;i<5;i++){const a=i*1.26;eggs.push(ball(g,.15,'#ffffff',Math.cos(a)*(i?.24:0),.78,Math.sin(a)*(i?.24:0),{basic:1}));}
   add(g,geo('dome',()=>new T.SphereGeometry(.52,18,10,0,6.283,0,Math.PI/2)),mat('#bfe4ff',{transparent:true,opacity:.22,depthWrite:false}),0,.64,0);
   cyl(g,.06,.06,.16,'#3a4056',0,1.2,0);box(g,.3,.16,.06,'#14151c',0,.3,.62);box(g,.08,.08,.02,ring,0,.3,.66,{basic:1});
   anim=(t,j)=>{const k=j?1-j.t/j.T:0,col=j?LB().PRODUCTS[j.out.p].color:'#ffffff';eggs.forEach((e,i)=>{e.visible=!!j;e.material=mat(col,{basic:1});const s=.35+k*.65;e.scale.setScalar(s);e.position.y=.74+(j&&j.t>0?Math.abs(Math.sin(t*3+i))*.07:.04);});};break;}
  case'melangeur':{cyl(g,.56,.56,.12,'#2b2e40',0,.06,0);cyl(g,.5,.46,.9,'#7c4dd6',0,.57,0);cyl(g,.54,.54,.1,ring,0,1.04,0,{basic:1});cyl(g,.53,.53,.08,'#5a3aa0',0,.4,0);
   const rot=new T.Group();rot.position.y=1.14;g.add(rot);cyl(rot,.06,.06,.34,'#c9d2e8',0,.1,0);box(rot,.72,.07,.12,'#c9d2e8',0,.26,0);ball(rot,.1,'#ff2fa0',.36,.26,0,{basic:1});ball(rot,.1,'#23e6ff',-.36,.26,0,{basic:1});
   box(g,.34,.3,.06,'#14151c',0,.66,.5);const dot=ball(g,.07,'#35e08a',0,.66,.55,{basic:1});
   anim=(t,j)=>{rot.rotation.y=j&&j.t>0?t*6:0;dot.material=mat(j?j.t>0?'#ffd166':'#35e08a':'#555a70',{basic:1});};break;}
  case'table':{box(g,2.9,.12,1.1,'#c79a68',0,.82,0);for(const x of[-1.32,1.32])for(const z of[-.44,.44])box(g,.12,.78,.12,'#5a4432',x,.39,z);box(g,2.6,.06,.9,'#8a6a4a',0,.3,0);
   const packs=[];['#ff4fa3','#23c4d8','#ffd166','#35e08a'].forEach((c,i)=>packs.push(box(g,.26,.2,.26,c,-1.05+i*.34,.98,-.22)));
   box(g,.5,.34,.4,'#d8d2c4',.8,1.05,-.1);box(g,.52,.06,.12,'#e8313f',.8,1.23,-.1);const press=box(g,.34,.14,.34,ring,0,1.3,.1,{basic:1});box(g,.08,.5,.08,'#3a4056',0,1.55,-.15);
   anim=(t,j)=>{press.position.y=j&&j.t>0?1.02+Math.abs(Math.sin(t*9))*.3:1.3;packs.forEach((p,i)=>p.visible=!j||j.t<=0||i<4*(1-j.t/j.T));};break;}
  case'etagere':{for(const x of[-1.4,1.4])box(g,.1,1.8,.6,'#6b5138',x,.9,0);for(const y of[.35,.95,1.55])box(g,2.8,.08,.6,'#8a6a4a',0,y,0);
   const jars=[];for(let r=0;r<3;r++)for(let i=0;i<7;i++){const j=cyl(g,.14,.14,.3,'#cfe8ff',-1.14+i*.38,.54+r*.6,0,{transparent:true,opacity:.85},10);cyl(g,.15,.15,.05,ring,-1.14+i*.38,.71+r*.6,0,null,10);jars.push(j);}
   anim=()=>{const L=LB().L(),n=Math.ceil(Math.min(1,LB().units(L.stock)/LB().capacity())*jars.length);jars.forEach((j,i)=>{const s=L.stock[i%Math.max(1,L.stock.length)];j.material=mat(i<n&&s?LB().PRODUCTS[s.p].color:'#5b6076',{transparent:true,opacity:.9});});};break;}
  case'lampe':{cyl(g,.28,.34,.08,'#2b2e40',0,.04,0);cyl(g,.04,.04,1.3,'#c9d2e8',0,.72,0,null,8);const b=ball(g,.27,'#ffd166',0,1.5,0,{basic:1});cyl(g,.16,.34,.2,'#ff7a45',0,1.76,0);
   add(g,geo('halo',()=>new T.CircleGeometry(.85,24)),mat('#ffd166',{basic:1,transparent:true,opacity:.18,depthWrite:false}),0,.03,0).rotation.x=-Math.PI/2;anim=t=>b.scale.setScalar(1+Math.sin(t*2.4)*.04);break;}
  case'ventilo':{cyl(g,.34,.42,.1,'#2b2e40',0,.05,0);cyl(g,.06,.06,.9,'#c9d2e8',0,.55,0,null,8);const rot=new T.Group();rot.position.set(0,1.08,.14);g.add(rot);ball(g,.17,'#23c4d8',0,1.08,.02);
   for(let i=0;i<3;i++){const p=new T.Group();p.rotation.z=i*2.094;rot.add(p);box(p,.16,.42,.04,'#f2f3f8',0,.26,0);}ball(rot,.08,'#ff2fa0',0,0,.02,{basic:1});anim=t=>rot.rotation.z=t*11;break;}
  default:{cyl(g,.34,.26,.42,'#b8572b',0,.21,0);cyl(g,.36,.36,.07,'#d0703d',0,.43,0);cyl(g,.18,.2,.8,'#3f9a58',0,.84,0);ball(g,.18,'#3f9a58',0,1.24,0);cyl(g,.09,.09,.36,'#3f9a58',.3,.98,0);ball(g,.09,'#3f9a58',.3,1.17,0);box(g,.24,.09,.09,'#3f9a58',.2,.8,0);
   for(const x of[-.07,.07]){ball(g,.045,'#ffffff',x,1.08,.18,{basic:1});ball(g,.022,'#14151c',x,1.08,.22,{basic:1});}}
 }
 g.userData={id:it.id,anim};return g;}

function textPanel(w,h,lines,bg,fg){const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*h/w);const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);x.strokeStyle=fg;x.lineWidth=12;x.strokeRect(10,10,c.width-20,c.height-20);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';
 lines.forEach(([t,s],i)=>{x.font=`900 ${s}px system-ui`;x.fillText(t,256,c.height*(i+1)/(lines.length+1),470);});const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));}
function build(){scene=new T.Scene();scene.background=new T.Color('#140f2a');scene.add(new T.HemisphereLight(0xfff4e4,0x55456a,2.1));const sun=new T.DirectionalLight(0xfff0d8,1.3);sun.position.set(3,8,6);scene.add(sun);
 const k=spec(),w=W(),d=D(),deco=new T.Group();scene.add(deco);
 /* sol à carreaux */
 const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle=k.floor;x.fillRect(0,0,64,64);x.fillStyle='rgba(255,255,255,.08)';x.fillRect(0,0,32,32);x.fillRect(32,32,32,32);x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=2;x.strokeRect(0,0,64,64);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(k.w,k.d);map.anisotropy=4;
 const floor=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshLambertMaterial({map}));floor.rotation.x=-Math.PI/2;deco.add(floor);
 box(deco,w+.5,WALL,.25,k.wall,0,WALL/2,-d/2-.125);for(const s of[-1,1])box(deco,.25,WALL,d,k.wall,s*(w/2+.125),WALL/2,0);
 box(deco,w+.5,.14,.3,'#2b2236',0,.07,-d/2-.05);box(deco,w+.5,.12,.32,'#2b2236',0,WALL+.04,-d/2-.125);
 /* façade basse, avec la porte */
 const dx=cx(doorCol())+C/2,gap=C*.92;for(const[a,b]of[[-w/2-.25,dx-gap/2],[dx+gap/2,w/2+.25]])if(b>a)box(deco,b-a,.3,.22,k.wall,(a+b)/2,.15,d/2+.11);
 for(const s of[-1,1])box(deco,.14,1,.24,'#35e08a',dx+s*gap/2,.5,d/2+.11,{basic:1});
 const mat_=new T.Mesh(new T.PlaneGeometry(gap*.86,C*.6),new T.MeshBasicMaterial({color:'#35e08a',transparent:true,opacity:.5}));mat_.rotation.x=-Math.PI/2;mat_.position.set(dx,.012,d/2-C*.36);deco.add(mat_);
 /* affiche et soupirail au fond */
 const af=textPanel(2.3,1.25,[['ARRÊTÉ N° 12',62],['INTERDIT DE RIRE',50],['(sauf dérogation)',34]],'#f4efe0','#7a1f2b');af.position.set(-w/4,1.45,-d/2+.02);af.rotation.z=-.03;deco.add(af);
 const mu=textPanel(1.5,.55,[['FAIT MAIN, FAIT MARRER',34]],'#1d1640','#ffd166');mu.position.set(w/4,1.85,-d/2+.02);deco.add(mu);
 box(deco,1.3,.5,.06,'#1c2b45',w/4,1.05,-d/2+.02);box(deco,1.2,.42,.02,'#8fd0ff',w/4,1.05,-d/2+.06,{basic:1});for(let i=-2;i<=2;i++)box(deco,.04,.46,.02,'#2b2236',w/4+i*.24,1.05,-d/2+.08);
 /* grille et case visée (aménagement) */
 const pts=[];for(let i=0;i<=k.w;i++)pts.push(cx(i),.015,-d/2,cx(i),.015,d/2);for(let j=0;j<=k.d;j++)pts.push(-w/2,.015,cz(j),w/2,.015,cz(j));
 const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(pts,3));grid=new T.LineSegments(lg,new T.LineBasicMaterial({color:0x23e6ff,transparent:true,opacity:.65}));grid.visible=false;scene.add(grid);
 hl=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x35e08a,transparent:true,opacity:.45,depthWrite:false}));hl.rotation.x=-Math.PI/2;hl.position.y=.02;hl.visible=false;scene.add(hl);
 group=new T.Group();scene.add(group);models.clear();sync();
 me=G.chars.make(S().look||G.chars.DEF);me.group.add(G.chars.shadow(.95,.95));scene.add(me.group);
 cam=new T.PerspectiveCamera(42,1,.2,80);}
/* aligne les maillages sur la sauvegarde */
function sync(){if(!group)return;const seen=new Set();for(const it of local().items){seen.add(it.id);let m=models.get(it.id);if(m&&m.userData.lv!==it.lv){group.remove(m);m=null;}
  if(!m){m=model(it);m.userData.lv=it.lv;models.set(it.id,m);group.add(m);}place(m,it);}
 for(const[k,m]of models)if(!seen.has(k)){group.remove(m);models.delete(k);}labels();}
function place(m,it){const r=LB().rectOf(it);m.position.set(cx(it.x)+r.w*C/2,0,cz(it.y)+r.d*C/2);m.rotation.y=-it.r*Math.PI/2;}

/* ---------- entrer, sortir ---------- */
function enter(name){if(room||!LB().L().own[name])return;id=name;ui().close();ui().releaseAll();build();room=name;editing=false;sel=0;drag=down=null;
 const dx=cx(doorCol())+C/2;P.x=dx;P.z=D()/2-C*.5;P.a=Math.PI;dom();document.body.classList.add('indoor');G.audio.play('door');last=performance.now();hudT=0;camera_(1);
 const l=LB().L();if(!l.helpEdit&&l.inv.length){l.helpEdit=1;ui().toast('🛠️ Touche « Aménager » pour poser ton matériel');}step(0);}
function exit(){if(!room)return;edit(false);ui().close();room=null;document.body.classList.remove('indoor','editing');$('#llab').innerHTML='';if(me){me.dispose();me=null;}
 scene.traverse(o=>{if(o.isMesh&&o.material.map&&!o.userData.keep){o.material.map.dispose();}});scene=group=grid=hl=null;models.clear();ui().objective('','');G.audio.play('door');GM().cam.drag=9;G.persist();}

/* ---------- caméra ---------- */
function camera_(snap){if(!cam)return;const a=innerWidth/innerHeight,p=editing?1.05:.93,t=2*Math.tan(21*Math.PI/180),d=D(),w=W();
 let dist_=Math.max((d*Math.sin(p)+(editing?3:1.9))/t,(w+1.4)/(t*a)),x=0,z=editing?.75:.1;
 if(!editing&&dist_>10.5){const k=dist_-10.5;dist_=10.5;x=clamp(P.x,-k*.55,k*.55);z=clamp(P.z,-k*.5,k*.5);}
 if(cam.aspect!==a){cam.aspect=a;cam.updateProjectionMatrix();}
 const tx=x,ty=.4,tz=z,c=cam.userData.t||(cam.userData.t={x:tx,y:ty,z:tz,d:dist_,p}),k=snap?1:.18;c.x=lerp(c.x,tx,k);c.z=lerp(c.z,tz,k);c.d=lerp(c.d,dist_,k);c.p=lerp(c.p,p,k);
 cam.position.set(c.x,c.y+Math.sin(c.p)*c.d,c.z+Math.cos(c.p)*c.d);cam.lookAt(c.x,c.y,c.z);cam.updateMatrixWorld();}

/* ---------- à chaque pas de simulation ---------- */
const radius=.3;
function bump(){const hw=W()/2-radius,hd=D()/2-radius;
 for(const it of local().items){const r=LB().rectOf(it),x0=cx(it.x)+.12,x1=cx(it.x)+r.w*C-.12,z0=cz(it.y)+.12,z1=cz(it.y)+r.d*C-.12,qx=clamp(P.x,x0,x1),qz=clamp(P.z,z0,z1),dx=P.x-qx,dz=P.z-qz,d=Math.hypot(dx,dz);
  if(d>=radius)continue;if(d>.001){P.x=qx+dx/d*radius;P.z=qz+dz/d*radius;}else{const m=Math.min(P.x-x0,x1-P.x,P.z-z0,z1-P.z);if(m===P.x-x0)P.x=x0-radius;else if(m===x1-P.x)P.x=x1+radius;else if(m===P.z-z0)P.z=z0-radius;else P.z=z1+radius;}}
 P.x=clamp(P.x,-hw,hw);P.z=clamp(P.z,-hd,hd);}
function step(dt){if(!room)return;const gm=GM();gm.state.time=(gm.state.time+dt/60)%24;LB().update(dt);
 const s=G.story.cur;if(s&&s.m.team){exit();return;}
 const i=gm.input,m=editing?0:Math.min(1,Math.hypot(i.mx,i.my));let sp=0;i.jump=i.attack=i.dodge=false;
 if(m>.12){sp=1.6+m*1.8;const a=Math.atan2(i.mx,i.my);P.a=wrap(P.a+clamp(wrap(a-P.a),-14*dt,14*dt));P.x+=Math.sin(a)*sp*dt;P.z+=Math.cos(a)*sp*dt;}
 bump();me.group.position.set(P.x,0,P.z);me.group.rotation.y=P.a;me.anim(dt,sp>2.8?'run':sp>.2?'walk':'idle',sp);
 gm.P.speed=0;
 G.audio.update({engine:null,gas:0,kind:null,id:null,electric:false,speed:0,slip:0,near:[],siren:0,tense:false,amb:{city:.12,nature:false,rain:false,sea:0,night:false}});
 hudT-=dt;if(hudT<=0){hudT=.3;hud();}}
/* pendant un dialogue : le héros reste animé */
function hud(){const l=LB().L(),o=LB().objective(),ex=$('#lExit');
 /* sur le paillasson, le bouton d'action dit déjà « Sortir » : un seul suffit */
 if(ex)ex.classList.toggle('off',!editing&&Math.hypot(P.x-(cx(doorCol())+C/2),P.z-D()/2)<.6);
 if(editing)ui().objective(sel?'Glisse-la où tu veux, puis « Terminé »':l.inv.length?'Touche une machine de ta réserve':'Glisse les machines pour les déplacer','Aménagement · '+spec().short);
 else if(o&&l.follow)ui().objective(LB().objectiveText(),spec().name);else ui().objective('Stock '+LB().units(l.stock)+'/'+LB().capacity()+' · sale '+euro(l.sale),spec().name);}
/* à chaque image affichée */
function frame(){const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now;
 /* un panneau ouvert met le jeu en pause en solo : dans un local, la fabrication continue */
 if(G.mobile.stopped)LB().economy(dt);
 camera_();const t=now/1000;for(const it of local().items){const m=models.get(it.id);if(!m){sync();return;}if(m.userData.anim)m.userData.anim(t,it.job);}
 if(drag||sel)highlight();labels();refresh();}
/* petites étiquettes au-dessus des machines */
function labels(){const box_=$('#llab');if(!box_||!room||!cam)return;const list=ui().panelOpen?[]:local().items;let n=0;const v=new T.Vector3();
 for(const it of list){const j=it.job;let text='',cls='';if(j){if(j.t>0)text='⏳ '+Math.ceil(j.t)+' s';else{text='✅ Prêt';cls='ok';}}else if(it.type==='couveuse'&&!editing)text='🥚 Vide';
  if(!text)continue;const m=models.get(it.id);if(!m)continue;v.copy(m.position);v.y=1.75;v.project(cam);let e=box_.children[n];if(!e){e=document.createElement('span');box_.appendChild(e);}n++;
  if(e.textContent!==text)e.textContent=text;if(e.className!==cls)e.className=cls;e.style.transform=`translate(-50%,-50%) translate(${((v.x+1)/2*innerWidth).toFixed(0)}px,${((1-v.y)/2*innerHeight).toFixed(0)}px)`;}
 while(box_.children.length>n)box_.lastChild.remove();}

/* ---------- interactions ---------- */
const reach=it=>{const r=LB().rectOf(it);return Math.hypot(P.x-clamp(P.x,cx(it.x),cx(it.x)+r.w*C),P.z-clamp(P.z,cz(it.y),cz(it.y)+r.d*C));};
function context(){if(!room||editing)return[];const out=[];
 if(Math.hypot(P.x-(cx(doorCol())+C/2),P.z-D()/2)<.6)out.push({label:'Sortir',icon:'🚪',d:.4,run:exit});
 for(const it of local().items){const d=reach(it);if(d<.85){const m=LB().MACHINES[it.type];out.push({label:(it.job&&it.job.t<=0?'Récupérer : ':'Utiliser : ')+m.name,icon:m.icon,d,run:()=>use(it)});}}
 return out.sort((a,b)=>a.d-b.d);}

/* ---------- aménagement ---------- */
function free(it){const r=LB().rectOf(it),k=spec();if(r.x0<0||r.y0<0||r.x1>k.w||r.y1>k.d)return false;
 const dc=doorCol();if(r.x0<=dc&&r.x1>dc&&r.y1>k.d-1)return false;
 return!local().items.some(o=>{if(o===it)return false;const q=LB().rectOf(o);return r.x0<q.x1&&q.x0<r.x1&&r.y0<q.y1&&q.y0<r.y1;});}
const current=()=>local().items.find(i=>i.id===sel);
function highlight(){const it=current();if(!it){hl.visible=false;return;}const r=LB().rectOf(it),ok=free(it);hl.visible=true;hl.scale.set(r.w*C-.06,r.d*C-.06,1);hl.position.set(cx(it.x)+r.w*C/2,.025,cz(it.y)+r.d*C/2);hl.material.color.set(ok?0x35e08a:0xff3b5c);const m=models.get(it.id);if(m){place(m,it);m.position.y=drag?.25:0;}}
function select(n){const old=models.get(sel);if(old)old.position.y=0;sel=n;if(hl)hl.visible=false;bar();hudT=0;}
function edit(on){if(!room||editing===on)return;editing=on;drag=down=null;select(0);grid.visible=on;document.body.classList.toggle('editing',on);ui().releaseAll();bar();hud();if(!on)G.persist();}
/* pose une machine de la réserve à la première place libre */
function fromStock(type){const L=LB().L(),k=spec(),i=L.inv.findIndex(x=>x.type===type);if(i<0)return false;const src=L.inv[i],it={id:src.id,type,lv:src.lv,x:0,y:0,r:0,job:null};
 const list=local().items;for(let r=0;r<2;r++)for(let y=0;y<k.d;y++)for(let x=0;x<k.w;x++){Object.assign(it,{x,y,r});if(free(it)){L.inv.splice(i,1);list.push(it);sync();select(it.id);G.audio.play('pop');G.persist();return true;}}
 ui().toast('Plus de place : déplace ou range une machine','bad');return false;}
function rotate(){const it=current();if(!it)return;const before={x:it.x,y:it.y,r:it.r};it.r=(it.r+1)%2;
 /* si ça dépasse, on cherche la place libre la plus proche */
 if(!free(it)){const k=spec();let best=null,bd=1e9;for(let y=0;y<k.d;y++)for(let x=0;x<k.w;x++){it.x=x;it.y=y;const d=Math.abs(x-before.x)+Math.abs(y-before.y);if(d<bd&&free(it)){bd=d;best={x,y};}}if(best)Object.assign(it,best);else{Object.assign(it,before);ui().toast('Pas la place de la tourner','bad');}}
 sync();highlight();G.audio.play('click');G.persist();}
function store(){const it=current();if(!it)return;if(it.job)return ui().toast('Attends la fin de sa fournée et récupère-la','bad');const L=LB().L(),list=local().items;list.splice(list.indexOf(it),1);L.inv.push({id:it.id,type:it.type,lv:it.lv});select(0);sync();G.audio.play('click');G.persist();}
/* le doigt sur la grille */
function ray(e){const r=renderer.domElement.getBoundingClientRect(),n=new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),rc=new T.Raycaster();rc.setFromCamera(n,cam);
 const hit=rc.intersectObjects(group.children,true)[0];let o=hit&&hit.object;while(o&&o.parent!==group)o=o.parent;
 const o0=rc.ray.origin,dir=rc.ray.direction,t=dir.y<-1e-4?-o0.y/dir.y:0,px=o0.x+dir.x*t,pz=o0.z+dir.z*t;
 let item=o?local().items.find(i=>i.id===o.userData.id):null;const col=Math.floor((px+W()/2)/C),row_=Math.floor((pz+D()/2)/C);
 if(!item)item=local().items.find(i=>{const q=LB().rectOf(i);return col>=q.x0&&col<q.x1&&row_>=q.y0&&row_<q.y1;})||null;
 return{item,col,row:row_,inside:col>=0&&row_>=0&&col<spec().w&&row_<spec().d};}
function pdown(e){if(!room||ui().panelOpen||down)return;const h=ray(e);down={id:e.pointerId,x:e.clientX,y:e.clientY,h,moved:false};
 if(editing&&h.item){select(h.item.id);const it=h.item,r=LB().rectOf(it);drag={id:it.id,ox:clamp(h.col-it.x,0,r.w-1),oy:clamp(h.row-it.y,0,r.d-1),x:it.x,y:it.y};highlight();}}
function pmove(e){if(!down||e.pointerId!==down.id)return;if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>9)down.moved=true;
 if(!drag||!down.moved)return;const it=current();if(!it)return;const h=ray(e),r=LB().rectOf(it),k=spec();
 /* au sol : on ignore la machine touchée pour viser la case */
 const v=floorCell(e);it.x=clamp(v.col-drag.ox,0,k.w-r.w);it.y=clamp(v.row-drag.oy,0,k.d-r.d);highlight();}
function floorCell(e){const r=renderer.domElement.getBoundingClientRect(),n=new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),rc=new T.Raycaster();rc.setFromCamera(n,cam);
 const o=rc.ray.origin,d=rc.ray.direction,t=d.y<-1e-4?-o.y/d.y:0;return{col:Math.floor((o.x+d.x*t+W()/2)/C),row:Math.floor((o.z+d.z*t+D()/2)/C)};}
function pup(e){if(!down||e.pointerId!==down.id)return;const d=down;down=null;
 if(!room)return;
 if(drag){const it=current();if(it){if(!free(it)){it.x=drag.x;it.y=drag.y;ui().toast('Pas là : la place est prise (la porte doit rester libre)','bad');}else if(it.x!==drag.x||it.y!==drag.y){G.audio.play('pop');G.mobile.vibrate(15);G.persist();}drag=null;highlight();const m=models.get(it.id);if(m)m.position.y=0;}drag=null;return;}
 if(d.moved||e.type==='pointercancel')return;
 if(editing){const it=current();if(it&&d.h.inside&&!d.h.item){const before={x:it.x,y:it.y},r=LB().rectOf(it),k=spec();it.x=clamp(d.h.col,0,k.w-r.w);it.y=clamp(d.h.row,0,k.d-r.d);if(!free(it))Object.assign(it,before);else{G.audio.play('pop');G.persist();}highlight();}else if(!d.h.item)select(0);}
 else if(d.h.item)use(d.h.item);}

/* ---------- barre d'aménagement et boutons ---------- */
let made=false;
function dom(){if(made)return;made=true;const mk=(idn,tag,cls,html)=>{const e=document.createElement(tag);e.id=idn;if(cls)e.className=cls;if(html)e.innerHTML=html;return e;};
 const hud_=$('#hud'),ex=mk('lExit','button','pill off-out','<i>🚪</i><span>Sortir</span>'),ed=mk('lEdit','button','pill off-out','<i>🛠️</i><span>Aménager</span>'),barEl=mk('lbar','div',''),lab=mk('llab','div','');
 ex.onclick=()=>{G.audio.play('click');exit();};ed.onclick=()=>{G.audio.play('click');edit(true);};hud_.append(lab,ex,ed,barEl);
 const c=renderer.domElement;c.addEventListener('pointerdown',pdown);c.addEventListener('pointermove',pmove);c.addEventListener('pointerup',pup);c.addEventListener('pointercancel',pup);
 addEventListener('keydown',e=>{if(!room||ui().panelOpen)return;if(editing){if(e.code==='KeyR')rotate();if(e.code==='Escape'){e.stopImmediatePropagation();edit(false);}}},true);}
function bar(){const b=$('#lbar');if(!b)return;b.innerHTML='';if(!editing)return;const L=LB().L(),counts={};for(const i of L.inv)counts[i.type]=(counts[i.type]||0)+1;
 const tray=document.createElement('div');tray.className='ltray';b.appendChild(tray);
 const btn=(parent,html,run,cls,key)=>{const x=document.createElement('button');x.className='btn'+(cls?' '+cls:'');x.innerHTML=html;if(key)x.dataset.k=key;x.onclick=e=>{e.stopPropagation();G.audio.play('click');run();};parent.appendChild(x);return x;};
 for(const t in counts)btn(tray,`${LB().MACHINES[t].icon} ${esc(LB().MACHINES[t].name.split(' ')[0])}${counts[t]>1?' ×'+counts[t]:''}`,()=>{fromStock(t);bar();},'alt',t);
 if(current()){btn(b,'⟳',rotate,'alt','rot').setAttribute('aria-label','Tourner');btn(b,'📥 Ranger',store,'alt','store');}
 btn(b,'🛒 Boutique',shop,'alt','shop');btn(b,'✓ Terminé',()=>edit(false),'','done');}
function shop(){ui().panel('🛒 Boutique de la Combine',b=>{const L=LB().L();LB().money(b);for(const t in LB().MACHINES){const m=LB().MACHINES[t],n=L.inv.filter(i=>i.type===t).length+Object.values(L.own).flatMap(o=>o.items).filter(i=>i.type===t).length;
   const r=LB().row(b,m.name,`${m.desc} · ${m.w>1?'2 cases':'1 case'}${n?' · tu en as '+n:''}`,[{t:euro(m.price),off:L.sale+S().money<m.price,run:()=>{LB().buyMachine(t);bar();hudT=0;}}],m.icon);r.dataset.m=t;}},'phone');}

/* ---------- panneaux des machines ---------- */
function use(it){if(!room)return;if(it.job&&it.job.t<=0&&!it.job.auto){const n=LB().collect(it);if(n){ui().toast(`📦 +${n} billes au stock`,'good');return;}}
 mixLot=null;openMachine(it);}
const state=it=>!it.job?'none':it.job.t>0?'run':'done';
function jobRow(b,it){const j=it.job,p=LB().PRODUCTS[j.out.p],done=j.t<=0;
 const r=LB().row(b,done?`${p.name} × ${j.out.n} : prêt`:`${p.name} × ${j.out.n}`,done?'Récupère la fournée':'Reste '+Math.ceil(j.t)+' s · tu peux fermer, ça continue',done?[{t:'Récupérer',run:()=>{if(LB().collect(it)&&!it.job)setTimeout(()=>ui().close(),0);}}]:[],p.icon);
 const e=LB().bar(r,1-j.t/j.T);live={it,title:'',state:state(it),bar:e.firstChild,text:done?null:r.querySelector('.tx span'),stock:LB().units(LB().L().stock)};}
function openMachine(it){const M=LB().MACHINES[it.type],title=M.icon+' '+M.name+(it.lv>1?' · niv. '+it.lv:'');
 ui().panel(title,b=>{const L=LB().L();live=null;
  if(!local()||!local().items.includes(it)){LB().note(b,'Cette machine a été rangée.');return;}
  LB().money(b);
  if(it.type==='couveuse'){if(it.job)jobRow(b,it);else for(const id_ in LB().PRODUCTS){const p=LB().PRODUCTS[id_];if(!LB().prodOpen(id_))continue;const g=LB().gratis(id_,false),a=LB().germCost(id_,false,it.lv),z=LB().germCost(id_,true,it.lv),q=(it.lv>1?1:0)+(LB().beside(local(),it,'lampe')?1:0);
      const r=LB().row(b,p.name,`${LB().COUV.yield[it.lv-1]} billes en ${Math.round(p.time*LB().COUV.time[it.lv-1])} s · ${LB().STARS[Math.min(3,q)]} · ${euro(LB().value(id_,Math.min(3,q),[]))} pièce`,
       [{t:g?'Lancer (offert)':'Lancer '+euro(a),off:!g&&L.sale+S().money<a,run:()=>LB().startBatch(local(),it,id_,false)},{t:'★+ '+euro(z),alt:1,off:L.sale+S().money<z,run:()=>LB().startBatch(local(),it,id_,true)}],p.icon);r.dataset.p=id_;}}
  else if(it.type==='melangeur'){if(it.job)jobRow(b,it);else mixer(b,it);}
  else if(it.type==='table'){if(it.job)jobRow(b,it);else{const list=L.stock.filter(s=>!s.pack);if(!list.length)LB().note(b,'Rien à emballer : récupère d’abord une fournée à la couveuse.');
      for(const s of list)LB().row(b,LB().lotText(s),LB().fxText(s.fx)+' · en vrac',[{t:'Emballer',run:()=>LB().startPack(it,s)}],LB().PRODUCTS[s.p].icon);}}
  else if(it.type==='etagere'){LB().note(b,`Place pour le stock : ${LB().capacity()} billes.`);LB().stockRows(b);}
  else if(it.type==='lampe'){LB().note(b,local().items.some(o=>o.type==='couveuse'&&LB().touching(o,it))?'Elle réchauffe une couveuse : qualité +1. 💛':'Colle-la à une couveuse pour gagner une étoile de qualité.');}
  else if(it.type==='ventilo'){LB().note(b,local().items.some(o=>(o.type==='couveuse'||o.type==='melangeur')&&LB().touching(o,it))?'Il souffle sur une machine : 35 % plus vite. 🌬️':'Colle-le à une couveuse ou à un tambour.');}
  else LB().note(b,'Il te regarde. Tu te sens soutenu.');
  if(M.up.length&&it.lv<3){const cost=M.up[it.lv-1],gain={couveuse:'plus vite et plus de billes, qualité +1',melangeur:'plus de billes à la fois, plus d’effets',table:'emballe bien plus vite',etagere:'deux fois plus de place'}[it.type];
   const r=LB().row(b,'Améliorer : niveau '+(it.lv+1),gain,[{t:euro(cost),alt:1,off:!!it.job||L.sale+S().money<cost,run:()=>{if(LB().upgrade(it)){sync();setTimeout(()=>openMachine(it),0);}}}],'⬆️');r.classList.add('lup');}},'phone');
 if(live)live.title=title;}
function mixer(b,it){const L=LB().L(),list=L.stock.filter(s=>!s.pack);
 if(!list.length){LB().note(b,'Il faut des billes en vrac : récupère une fournée et mélange-la avant de l’emballer.');return;}
 if(!list.includes(mixLot))mixLot=list.length===1?list[0]:null;
 if(!mixLot){for(const s of list)LB().row(b,LB().lotText(s),LB().fxText(s.fx),[{t:'Choisir',run:()=>{mixLot=s;}}],LB().PRODUCTS[s.p].icon);return;}
 const s=mixLot,n=Math.min(s.n,LB().MIX.max[it.lv-1]);LB().row(b,`${LB().PRODUCTS[s.p].name} × ${n}`,'Actuellement : '+LB().fxText(s.fx),list.length>1?[{t:'Changer',alt:1,run:()=>{mixLot=null;}}]:[],LB().PRODUCTS[s.p].icon);
 LB().head(b,'Ajouter un ingrédient');for(const a in LB().ADDS){const A=LB().ADDS[a],fx=LB().mixResult(s.fx,a,LB().MIX.cap[it.lv-1]),cost=A.price*n;
  const r=LB().row(b,A.name,`→ ${LB().fxText(fx)} · ${euro(LB().value(s.p,s.q,fx))} pièce (avant ${euro(LB().value(s.p,s.q,s.fx))})`,[{t:'Mélanger '+euro(cost),off:L.sale+S().money<cost||fx.join()===s.fx.join(),run:()=>LB().startMix(it,s,a)}],A.icon);r.dataset.a=a;}}
/* la barre de progression avance, et le panneau se redessine quand la fournée change d'état */
function refresh(){const v=live;if(!v||!ui().panelOpen||$('#ptitle').textContent!==v.title)return;
 if(state(v.it)!==v.state){openMachine(v.it);return;}const j=v.it.job;if(!j)return;v.bar.style.width=Math.min(100,(1-j.t/j.T)*100)+'%';
 if(v.text){const s='Reste '+Math.ceil(j.t)+' s · tu peux fermer, ça continue';if(v.text.textContent!==s)v.text.textContent=s;}}

/* toucher une machine ou le bouton d'action ouvre un panneau sous le doigt : le « clic » qui suit
   ne doit rien déclencher dedans (sinon on lance ou on achète sans le vouloir) */
let pressed=null;
addEventListener('pointerdown',e=>{pressed=e.target;},true);
addEventListener('click',e=>{if(!e.detail||!pressed||!e.target.closest)return;const box_=e.target.closest('#panel,#dlg');if(box_&&!box_.contains(pressed)){e.stopImmediatePropagation();e.preventDefault();}},true);

return{attach,enter,exit,step,context,edit,use,openMachine,fromStock,rotate,store,shop,free,sync,select,
 get inside(){return!!room},get editing(){return editing},get room(){return room},P,
 /* pour les tests : position à l'écran du centre d'une case */
 screenOf(x,y){camera_(1);const v=new T.Vector3(cx(x)+C/2,0,cz(y)+C/2).project(cam),r=renderer.domElement.getBoundingClientRect();return[r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height];}};
})();
