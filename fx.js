/* Effets de conduite : fumée, poussière, embruns, traces de pneus, sillage, traits de vitesse, vibrations. Tout est généré. */
'use strict';
G.fx=(()=>{
const T=THREE,N=360,NF=150;let scene=null,renderer=null,pts=null,mat,P,Sz,Col,lines,linePos,clock=0,skid,wake,pi=0,was=false;
const parts=Array.from({length:N},()=>({t:0,life:0}));
/* feuilles soulevées : des points en forme de feuille qui tournoient puis retombent */
const leaves=Array.from({length:NF},()=>({t:0,life:0}));let fpts=null,fmat,FP,FS,FC,fi=0,fwas=false,prevVy=0;
const LEAF=[[.42,.5,.12],[.62,.46,.1],[.55,.27,.08],[.3,.36,.1],[.66,.55,.2]];
function leaf(x,y,z,vx,vy,vz){if(!fpts)return;const p=leaves[fi];fi=(fi+1)%NF;Object.assign(p,{x,y,z,vx,vy,vz,s:.1+Math.random()*.12,rgb:LEAF[Math.random()*LEAF.length|0],r:Math.random()*6.3,w:(Math.random()-.5)*14,t:0,life:1.4+Math.random()*1.4});}

/* rubans au sol : un tampon circulaire de quadrilatères qui s'effacent */
function Ribbon(max,life,y,rgb,alpha,grow){const pos=new Float32Array(max*12),col=new Float32Array(max*16),idx=new Uint16Array(max*6);
 for(let i=0;i<max;i++){const v=i*4;idx.set([v,v+1,v+2,v+2,v+1,v+3],i*6);for(let k=0;k<4;k++)col.set([rgb[0],rgb[1],rgb[2],0],(v+k)*4);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));g.setAttribute('color',new T.BufferAttribute(col,4).setUsage(T.DynamicDrawUsage));g.setIndex(new T.BufferAttribute(idx,1));
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-10}));mesh.frustumCulled=false;mesh.renderOrder=1;mesh.visible=false;
 const seg=Array.from({length:max},()=>null),last=new Map();let head=0,live=0,tick=0,dirty=false;
 function write(i){const s=seg[i],u=(clock-s.t)/life,a=u>=1?0:s.a*alpha*(u<.6?1:(1-u)/.4),w=1+grow*u;
  const put=(k,cx,cz,nx,nz)=>{const o=(i*4+k)*3;pos[o]=cx+nx*w;pos[o+1]=y+G.carte.alt(cx+nx*w,cz+nz*w);pos[o+2]=cz+nz*w;col[(i*4+k)*4+3]=a;};
  put(0,s.x0,s.z0,s.n0x,s.n0z);put(1,s.x0,s.z0,-s.n0x,-s.n0z);put(2,s.x1,s.z1,s.n1x,s.n1z);put(3,s.x1,s.z1,-s.n1x,-s.n1z);
  if(u>=1){seg[i]=null;live--;}dirty=true;}
 return{mesh,
  /* prolonge la traînée « key » jusqu'au point (x,z) */
  add(key,x,z,half,a){const p=last.get(key);if(!p||clock-p.t>.2||Math.hypot(x-p.x,z-p.z)>6){last.set(key,{x,z,t:clock,nx:null,nz:null});return;}
   const dx=x-p.x,dz=z-p.z,l=Math.hypot(dx,dz);if(l<.35){p.t=clock;return;}const nx=-dz/l*half,nz=dx/l*half;
   if(!seg[head])live++;seg[head]={x0:p.x,z0:p.z,x1:x,z1:z,n0x:p.nx===null?nx:p.nx,n0z:p.nz===null?nz:p.nz,n1x:nx,n1z:nz,t:clock,a};write(head);head=(head+1)%max;
   p.x=x;p.z=z;p.t=clock;p.nx=nx;p.nz=nz;},
  update(dt){tick-=dt;if(live&&tick<=0){tick=grow?.05:.3;for(let i=0;i<max;i++)if(seg[i])write(i);}
   if(dirty){dirty=false;g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;}mesh.visible=live>0;},
  get count(){return live;}};}

function init(sc,rd){scene=sc;renderer=rd||null;
 const g=new T.BufferGeometry();P=new Float32Array(N*3);Sz=new Float32Array(N);Col=new Float32Array(N*4);
 g.setAttribute('position',new T.BufferAttribute(P,3).setUsage(T.DynamicDrawUsage));g.setAttribute('aSize',new T.BufferAttribute(Sz,1).setUsage(T.DynamicDrawUsage));g.setAttribute('aCol',new T.BufferAttribute(Col,4).setUsage(T.DynamicDrawUsage));
 mat=new T.ShaderMaterial({uniforms:{scale:{value:300},night:G.render.U.uNight},transparent:true,depthWrite:false,
  vertexShader:'uniform float scale;attribute float aSize;attribute vec4 aCol;varying vec4 vC;void main(){vC=aCol;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(220.,aSize*scale/max(1.,-m.z));}',
  fragmentShader:'uniform float night;varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);float a=vC.a*smoothstep(.5,.12,d);if(a<.01)discard;gl_FragColor=vec4(pow(vC.rgb,vec3(2.2))*(1.-.65*night),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 pts=new T.Points(g,mat);pts.frustumCulled=false;pts.renderOrder=2;pts.visible=false;scene.add(pts);
 initFeuilles();skid=Ribbon(520,12,.09,[.04,.04,.06],.55,0);wake=Ribbon(220,2.6,-1.06,[.92,.97,1],.55,2.6);scene.add(skid.mesh,wake.mesh);
 /* traits de vitesse devant l'objectif */
 const lg=new T.BufferGeometry();linePos=new Float32Array(30*6);lg.setAttribute('position',new T.BufferAttribute(linePos,3).setUsage(T.DynamicDrawUsage));
 lines=new T.LineSegments(lg,new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,depthTest:false}));lines.frustumCulled=false;lines.visible=false;scene.add(lines);
 for(let i=0;i<30;i++)streak(i,-4-Math.random()*16);}

function initFeuilles(){const g=new T.BufferGeometry();FP=new Float32Array(NF*3);FS=new Float32Array(NF*2);FC=new Float32Array(NF*4);
 g.setAttribute('position',new T.BufferAttribute(FP,3).setUsage(T.DynamicDrawUsage));g.setAttribute('aF',new T.BufferAttribute(FS,2).setUsage(T.DynamicDrawUsage));g.setAttribute('aCol',new T.BufferAttribute(FC,4).setUsage(T.DynamicDrawUsage));
 fmat=new T.ShaderMaterial({uniforms:{scale:mat.uniforms.scale,night:G.render.U.uNight,sunC:G.render.U.uSunC},transparent:true,depthWrite:false,
  vertexShader:'uniform float scale;attribute vec2 aF;attribute vec4 aCol;varying vec4 vC;varying float vR;void main(){vC=aCol;vR=aF.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(90.,aF.x*scale/max(1.,-m.z));}',
  fragmentShader:'uniform float night;uniform vec3 sunC;varying vec4 vC;varying float vR;void main(){vec2 q=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);q=mat2(c,s,-s,c)*q;float plat=.3+.7*abs(sin(vR*1.7));vec2 e=vec2(q.x*2.1,q.y*4.2/plat);float a=vC.a*step(dot(e,e),1.);if(a<.05)discard;vec3 col=pow(vC.rgb,vec3(2.2))*(.35+.3*sunC)*(1.-.7*night)*(abs(q.y)<.018?.6:1.);gl_FragColor=vec4(col,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 fpts=new T.Points(g,fmat);fpts.frustumCulled=false;fpts.renderOrder=3;fpts.visible=false;scene.add(fpts);}

/* une bouffée : position, vitesse, taille de départ et d'arrivée, couleur, opacité, durée, pesanteur */
function puff(x,y,z,vx,vy,vz,s0,s1,rgb,a,life,grav){if(!pts)return;const p=parts[pi];pi=(pi+1)%N;Object.assign(p,{x,y,z,vx,vy,vz,s0,s1,rgb,a,life,t:0,grav:grav||0});}
const R=k=>(Math.random()-.5)*k;
const SMOKE=[.82,.82,.86],DUST=[.55,.45,.3],SAND=[.86,.74,.5],SPRAY=[.93,.97,1],SPARK=[1,.72,.25],GREY=[.6,.6,.66];
function burst(x,y,z,n){for(let i=0;i<n;i++)puff(x+R(.4),y+R(.4),z+R(.4),R(9),1+Math.random()*4,R(9),.16,.05,SPARK,1,.25+Math.random()*.2,14);
 for(let i=0;i<3;i++)puff(x+R(.5),y,z+R(.5),R(2),.8,R(2),.6,1.8,GREY,.5,.6);}

/* effets d'un véhicule piloté : à appeler à chaque image */
function vehicle(c,info,dt){if(!pts)return;const fx=Math.sin(c.ang),fz=Math.cos(c.ang),sp=Math.hypot(c.vx,c.vz),beta=Math.abs(c.beta||0);
 c.fxT=(c.fxT||0)+dt;const beat=c.fxT>.033;if(beat)c.fxT=0;
 if(c.def.type==='boat'){const L=c.v.len/2,w=c.v.wid/2;if(sp>2){wake.add('s',c.x-fx*L,c.z-fz*L,w*.45,clamp(sp/14,0,1));
    for(const s of[-1,1])wake.add('b'+s,c.x+fx*L*.3+fz*w*s*1.15,c.z+fz*L*.3-fx*w*s*1.15,.22,clamp(sp/18,0,.9));}
  if(beat&&sp>6){const k=clamp(sp/30,0,1);for(const s of[-1,1])puff(c.x+fx*L*.55+fz*w*s,-.8,c.z+fz*L*.55-fx*w*s,fz*s*2.5+c.vx*.35,1.5+k*3,-fx*s*2.5+c.vz*.35,.3,1.1,SPRAY,.6*k+.15,.55,9);
    puff(c.x-fx*(L+.3)+R(.6),-.9,c.z-fz*(L+.3)+R(.6),c.vx*.3+R(2),2+k*2,c.vz*.3+R(2),.45,1.4,SPRAY,.65,.6,8);}
  return;}
 const car=c.def.type==='car'||c.def.type==='kart',hw=car?c.v.wid/2-.22:0,back=c.v.len/2-.75;
 poussiere(c,info,dt,beat,sp,car,hw,back,fx,fz);
 const drift=sp>6&&beta>.13,lock=info.braking&&sp>13,spin=info.launch&&sp<9,wheels=car?[-1,1]:[0];
 if(drift||lock)for(const s of wheels)skid.add('w'+s,c.x-fx*back+fz*hw*s,c.z-fz*back-fx*hw*s,car?.13:.08,drift?clamp((beta-.1)*4,.25,1):.55);
 if(beat){const x=c.x-fx*back,z=c.z-fz*back;
  if(drift||lock||spin){const k=drift?clamp((beta-.12)*3.2,.15,1):spin?.45:.25,wet=G.world.weather==='pluie';
   for(const s of wheels)puff(x+fz*hw*s+R(.3),.25,z-fx*hw*s+R(.3),c.vx*.18+R(1.2),.5+Math.random(),c.vz*.18+R(1.2),.45,1.6+k,wet?SPRAY:SMOKE,(wet?.3:.42)*k+.08,.75);}
  else if(info.surf&&sp>7&&(info.surf.kind==='herbe'||info.surf.kind==='sable'))puff(x+R(1),.2,z+R(1),c.vx*.2+R(1.5),.6,c.vz*.2+R(1.5),.5,1.8,info.surf.kind==='sable'?SAND:DUST,clamp(sp/40,.1,.45),.8);
  else if(G.world.weather==='pluie'&&car&&sp>14)puff(x+R(c.v.wid),.2,z+R(.5),c.vx*.3,1,c.vz*.3,.35,1.2,SPRAY,.2,.35,4);}}

/* poussière et feuilles sous chaque roue : davantage à l'accélération et à la retombée (choc) */
function poussiere(c,info,dt,beat,sp,car,hw,back,fx,fz){const acc=dt>0?clamp((sp-(c.fxV===undefined?sp:c.fxV))/dt,-40,40):0;c.fxV=sp;
 const choc=acc<-18&&sp>3;if(!(beat&&sp>2.5)&&!choc)return;
 const kind=info.surf&&info.surf.kind,meuble=kind==='herbe'||kind==='sable',wet=G.world.weather==='pluie',zone=G.world.district(c.x,c.z),
  k=clamp(sp/28,0,1),elan=1+clamp(acc,0,12)/4+(info.launch?1.5:0)+(choc?3:0),arbres=zone==='forest'?.3:zone==='quartier'?.09:meuble?.12:.035;
 const W=car?[[-1,-back],[1,-back],[-1,back*.9],[1,back*.9]]:[[0,-back],[0,back]];
 for(let i=0;i<W.length;i++){const[s,l]=W[i],x=c.x+fx*l+fz*hw*s,z=c.z+fz*l-fx*hw*s,arriere=l<0;
  if(!wet&&(arriere||meuble||choc||Math.random()<.3)){const a=meuble?(.14+.26*k)*Math.min(1.6,elan):(.025+.06*k)*elan*(zone==='forest'||zone==='beach'?1.5:1);
   puff(x+R(.3),.12,z+R(.3),c.vx*.16+fz*s*(.6+Math.random())+R(.8),.3+Math.random()*(.5+elan*.25),c.vz*.16-fx*s*(.6+Math.random())+R(.8),.22,meuble?1.9:1.1,kind==='sable'?SAND:meuble?DUST:[.62,.57,.5],clamp(a,0,.55),.55+Math.random()*.4);}
  if(Math.random()<arbres*Math.min(1,sp/14)*elan*(arriere?1:.5))leaf(x+R(.5),.15,z+R(.5),c.vx*(.2+Math.random()*.25)+fz*s*R(4)+R(1.5),1.4+Math.random()*(1.4+elan*.4),c.vz*(.2+Math.random()*.25)-fx*s*R(4)+R(1.5));}}
/* atterrissage d'un saut à pied : un anneau de poussière */
function retombee(){const g=G.game;if(!g||!g.P)return;const P=g.P;if(!P.car&&prevVy<-3.5&&P.vy===0&&P.y>-.5){const k=clamp(-prevVy/9,0.4,1.6),zone=G.world.district(P.x,P.z),col=zone==='beach'?SAND:zone==='forest'?DUST:[.62,.57,.5];
   for(let i=0;i<12;i++){const a=i/12*6.283;puff(P.x+Math.cos(a)*.25,P.y+.08,P.z+Math.sin(a)*.25,Math.cos(a)*1.8*k,.35,Math.sin(a)*1.8*k,.18,.9,col,.3*k,.55);}
   if(zone==='forest'||zone==='quartier')for(let i=0;i<5*k;i++)leaf(P.x+R(.6),P.y+.1,P.z+R(.6),R(2.5),1.2+Math.random()*1.5,R(2.5));}
 prevVy=P.car?0:P.vy;}
function majFeuilles(dt){if(!fpts)return;let live=0;
 for(let i=0;i<NF;i++){const p=leaves[i];if(p.t>=p.life){FC[i*4+3]=0;FS[i*2]=0;continue;}p.t+=dt;live++;const f=Math.exp(-1.9*dt);p.vx*=f;p.vz*=f;p.vy=Math.max(p.vy-6*dt,-1.1);
  p.x+=(p.vx+Math.sin(p.t*7+p.r)*.45)*dt;p.z+=(p.vz+Math.cos(p.t*5+p.r)*.45)*dt;p.y+=p.vy*dt;if(p.y<.08){p.y=.08;p.vx*=.8;p.vz*=.8;p.w*=.85;}p.r+=p.w*dt;
  FP[i*3]=p.x;FP[i*3+1]=p.y+G.carte.alt(p.x,p.z);FP[i*3+2]=p.z;FS[i*2]=p.s;FS[i*2+1]=p.r;FC[i*4]=p.rgb[0];FC[i*4+1]=p.rgb[1];FC[i*4+2]=p.rgb[2];FC[i*4+3]=Math.min(1,(p.life-p.t)*3);}
 fpts.visible=live>0;if(live||fwas){const a=fpts.geometry.attributes;a.position.needsUpdate=a.aF.needsUpdate=a.aCol.needsUpdate=true;}fwas=live>0;}

function streak(i,z){const a=Math.random()*6.283,r=2.6+Math.random()*4,x=Math.cos(a)*r*1.5,y=Math.sin(a)*r*.8,o=i*6;linePos[o]=linePos[o+3]=x;linePos[o+1]=linePos[o+4]=y;linePos[o+2]=z;linePos[o+5]=z-1.4;}
function speedLines(camera,k,dt){if(!lines)return;lines.visible=k>.02;if(!lines.visible)return;lines.position.copy(camera.position);lines.quaternion.copy(camera.quaternion);lines.material.opacity=Math.min(.32,k*.32);
 for(let i=0;i<30;i++){const o=i*6;linePos[o+2]+=dt*(35+45*k);linePos[o+5]=linePos[o+2]-1-2.5*k;if(linePos[o+2]>-3)streak(i,-14-Math.random()*8);}lines.geometry.attributes.position.needsUpdate=true;}

function update(dt,camera){if(!pts)return;clock+=dt;let live=0;
 if(renderer&&camera)mat.uniforms.scale.value=renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360));
 for(let i=0;i<N;i++){const p=parts[i];if(p.t>=p.life){Col[i*4+3]=0;Sz[i]=0;continue;}p.t+=dt;const u=Math.min(1,p.t/p.life);live++;p.vy-=p.grav*dt;const f=Math.exp(-1.6*dt);p.vx*=f;p.vz*=f;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
  P[i*3]=p.x;P[i*3+1]=p.y+G.carte.alt(p.x,p.z);P[i*3+2]=p.z;Sz[i]=lerp(p.s0,p.s1,u);Col[i*4]=p.rgb[0];Col[i*4+1]=p.rgb[1];Col[i*4+2]=p.rgb[2];Col[i*4+3]=p.a*(1-u)*Math.min(1,u*8+.35);}
 pts.visible=live>0;if(live||was){const a=pts.geometry.attributes;a.position.needsUpdate=a.aSize.needsUpdate=a.aCol.needsUpdate=true;}was=live>0;
 retombee();majFeuilles(dt);skid.update(dt);wake.update(dt);}

/* vibrations (Android ; iOS les ignore). Réglage possible : G.save.vibrate=false */
function vibrate(p){if(G.save.vibrate===false||!navigator.vibrate)return;try{navigator.vibrate(p);}catch(e){}}

return{init,update,puff,leaf,vehicle,burst,speedLines,vibrate,get stats(){return{skid:skid?skid.count:0,wake:wake?wake.count:0,parts:parts.filter(p=>p.t<p.life).length,feuilles:leaves.filter(p=>p.t<p.life).length};}};
})();
