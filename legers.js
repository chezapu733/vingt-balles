/* Deux-roues, bateaux et kart : formes arrondies, peinture vernie, roues qui tournent.
   Avant = +z. Matériaux partagés avec les voitures (couleur par sommet, attribut pbr = rugosité, métal, vernis). */
'use strict';
G.legers=(()=>{
const T=THREE,CACHE=new Map();
const MAT={paint:[.28,.35,1],dark:[.35,.35,1],black:[.55,.1,0],tire:[.92,0,0],chrome:[.18,1,0],alu:[.38,.9,0],seat:[.7,0,0],glass:[.05,.9,0],wood:[.6,0,.3],white:[.3,.1,1],glow:[1,0,0]};
const FIX={black:'#17181d',tire:'#101013',chrome:'#d6dae4',alu:'#8c93a3',seat:'#1b1b20',glass:'#6d86a8',wood:'#b98a5a',white:'#eef0f4'};
/* un lot de pièces fusionnées : k = 0 tôle, 1 feux, 2 vitres */
function lot(){const L=[[],[],[]];
 return{L,add(geo,mat,col,pos,rot,k){const g=geo.index?geo.toNonIndexed():geo.clone();if(rot){g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);}if(pos)g.translate(pos[0],pos[1],pos[2]);
   L[k||0].push({g,m:MAT[mat]||MAT.black,c:new T.Color(col||FIX[mat]||FIX.black)});geo.dispose();}};}
function fusion(parts){if(!parts.length)return null;let n=0;for(const p of parts)n+=p.g.attributes.position.count;
 const P=new Float32Array(n*3),N=new Float32Array(n*3),K=new Float32Array(n*3),S=new Float32Array(n*3);let o=0;
 for(const p of parts){const m=p.g.attributes.position.count;P.set(p.g.attributes.position.array,o*3);N.set(p.g.attributes.normal.array,o*3);
  for(let i=o;i<o+m;i++){K.set([p.c.r,p.c.g,p.c.b],i*3);S.set(p.m,i*3);}o+=m;p.g.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('color',new T.BufferAttribute(K,3));g.setAttribute('pbr',new T.BufferAttribute(S,3));g.userData.shared=true;return g;}
/* profil de côté [z,y] extrudé sur une largeur w, arêtes arrondies */
function profil(pts,w,r){const s=new T.Shape();s.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++){const p=pts[i];p.length>2?s.quadraticCurveTo(p[2],p[3],p[0],p[1]):s.lineTo(p[0],p[1]);}
 const b=Math.min(r===undefined?.045:r,w*.4),g=new T.ExtrudeGeometry(s,{depth:Math.max(.005,w-2*b),bevelThickness:b,bevelSize:b*.8,bevelOffset:-b*.8,bevelSegments:3,curveSegments:10});
 g.translate(0,0,-(w-2*b)/2);g.rotateY(-Math.PI/2);return g;}
const tube=(pts,r,seg)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],p[2])),false,'catmullrom',.25),seg||20,r,8,false);
const cyl=(r,l,seg,r2)=>new T.CylinderGeometry(r2===undefined?r:r2,r,l,seg||16);
const boule=(x,y,z)=>{const g=new T.SphereGeometry(1,16,10);g.scale(x,y,z);return g;};
const X=[0,0,Math.PI/2],Z=[Math.PI/2,0,0];
/* une roue : pneu arrondi, jante, cinq branches, disque de frein */
function roue(r,w){const b=lot(),t=Math.min(w*.62,r*.34);
 const pneu=new T.TorusGeometry(r-t,t,12,28);pneu.scale(1,1,w/(2*t));b.add(pneu,'tire',null,null,[0,Math.PI/2,0]);
 const jante=new T.TorusGeometry(r-2*t,.022,8,28);b.add(jante,'chrome',null,null,[0,Math.PI/2,0]);
 for(let i=0;i<5;i++){const s=new T.BoxGeometry(w*.3,(r-2*t)*2,.03);b.add(s,'alu',null,null,[i*Math.PI/5,0,0]);}
 b.add(cyl(r*.17,w*.7),'chrome',null,null,X);b.add(cyl(r*.36,.012,24),'alu',null,[w*.22,0,0],X);return fusion(b.L[0]);}
const feu=(b,x,y,z,rx,ry,c)=>b.add(boule(rx,ry,.04),'glow',c,[x,y,z],null,1);

function scooter(b,col,dk){const R=.27;
 b.add(profil([[-.95,.46],[-.86,.8,-1,.68],[-.3,.82,-.6,.86],[-.08,.55,-.1,.8],[-.12,.34],[-.45,.4,-.3,.48],[-.62,.6,-.5,.58],[-.8,.44,-.76,.6]],.4,.1),'paint',col);
 b.add(profil([[-.7,.8],[-.62,.92,-.72,.9],[-.2,.9,-.4,.96],[-.08,.82,-.08,.9]],.3,.08),'seat');
 b.add(profil([[-.2,.2],[.42,.2],[.46,.3],[-.2,.32]],.4,.03),'black');
 b.add(profil([[.36,.24],[.52,.22],[.72,.62,.72,.36],[.55,1.04,.66,.9],[.46,1.02],[.5,.6,.56,.82],[.36,.3,.44,.42]],.38,.11),'paint',col);
 b.add(profil([[.5,.5],[.86,.52,.74,.66],[.9,.42,.94,.52],[.74,.5,.8,.56],[.52,.42,.64,.52]],.2,.06),'paint',col);
 b.add(tube([[-.34,1.08,.43],[-.2,1.12,.5],[0,1.1,.54],[.2,1.12,.5],[.34,1.08,.43]],.022),'chrome');
 for(const x of[-.33,.33]){b.add(cyl(.032,.13),'black',null,[x,1.082,.44],X);b.add(boule(.065,.04,.018),'chrome',null,[x*.9,1.24,.46]);b.add(tube([[x*.6,1.1,.5],[x*.9,1.22,.46]],.009,4),'black');}
 b.add(boule(.14,.09,.1),'paint',col,[0,1.08,.56]);feu(b,0,1.07,.655,.075,.055,'#fff6d0');feu(b,0,.72,-.95,.09,.04,'#ff2f4f');
 for(const x of[-.08,.08])b.add(tube([[x,.27,.68],[x*.8,.72,.53],[0,1.04,.5]],.028,8),'alu');
 b.add(tube([[.17,.26,-.3],[.19,.3,-.6],[.19,.36,-.88]],.05,8),'alu');
 b.add(tube([[-.14,.86,-.7],[-.12,.9,-.94],[.12,.9,-.94],[.14,.86,-.7]],.016,16),'chrome');
 return[[0,R,.68,1,R,.13],[0,R,-.62,0,R,.16]];}

function moto(b,col,dk,sport){const R=.36;
 b.add(profil([[-.08,.72],[.14,1.0,-.04,.98],[.46,.94,.34,1.06],[.5,.74],[.1,.68]],.34,.13),'paint',col);
 b.add(profil([[.36,.62],[.86,.82,.72,.6],[.84,1.06,.96,.98],[.62,1.14,.76,1.16],[.46,.96,.52,1.04]],.4,.12),'paint',col);
 b.add(profil([[-.3,.4],[.34,.34],[.66,.66,.62,.4],[.3,.72],[-.2,.62]],.32,.09),'dark',dk);
 b.add(profil([[-1.08,1.0],[-.6,.9,-.8,1.0],[-.4,.76,-.5,.84],[-.5,.7],[-.86,.84,-.66,.82]],.24,.08),'paint',col);
 b.add(profil([[-.66,.88],[-.5,.9],[-.08,.86,-.16,.96],[-.1,.76],[-.4,.76]],.28,.07),'seat');
 b.add(profil([[-.22,.34],[.3,.32],[.4,.62,.48,.44],[0,.68],[-.24,.56]],.24,.05),'alu');
 for(let i=0;i<4;i++)b.add(new T.BoxGeometry(.29,.018,.34),'black',null,[0,.4+i*.06,.08]);
 const glace=new T.CylinderGeometry(.17,.21,.2,20,1,true,-1,2);b.add(glace,'glass',null,[0,1.18,.62],[-.45,0,0],2);
 for(const x of[-.11,.11]){b.add(tube([[x,R,.8],[x,.72,.67],[x*.9,1.04,.54]],.033,8),'chrome');b.add(tube([[x,R,-.72],[x*.9,.48,-.2]],.036,4),'black');}
 b.add(tube([[-.38,1.05,.47],[-.18,1.09,.53],[0,1.08,.56],[.18,1.09,.53],[.38,1.05,.47]],.021),'black');
 for(const x of[-.37,.37]){b.add(cyl(.032,.13),'seat',null,[x,1.052,.472],X);b.add(boule(.07,.04,.02),'black',null,[x*.88,1.22,.52]);b.add(tube([[x*.55,1.07,.54],[x*.88,1.21,.52]],.009,4),'black');}
 b.add(tube([[.13,.5,.3],[.2,.36,.06],[.22,.38,-.35],[.22,.52,-.7]],.045,24),'alu');b.add(cyl(.085,.46,18,.07),'chrome',null,[.23,.58,-.82],[1.9,0,0]);
 for(const[z,y]of[[.8,.77],[-.72,.74]]){const g=new T.TorusGeometry(R+.06,.04,8,16,1.5);g.scale(1,1,2.2);b.add(g,'paint',col,[0,y-R-.02+.0,z],[0,Math.PI/2,.0]);}
 feu(b,0,.98,.885,.1,.065,'#fff6d0');feu(b,0,.97,-1.08,.07,.03,'#ff2f4f');
 for(const x of[-.178,.178])b.add(new T.BoxGeometry(.008,.025,.5),'glow','#23e6ff',[x,.82,.18],[-.1,0,0],1);
 return[[0,R,.8,1,R,.15],[0,R,-.72,0,R,.22]];}

/* coque : des sections reliées ; chaque bordé est lissé dans la longueur, le bouchain reste vif */
function coque(b,col,dk,L,w){const S=[[-1,.92,-.22,.06,.55],[-.6,.98,-.25,.05,.55],[-.1,1,-.25,.06,.55],[.35,.92,-.22,.08,.57],[.65,.66,-.14,.14,.6],[.86,.36,-.02,.24,.63],[1,.02,.4,.5,.66]];
 const C=S.map(s=>new T.Vector3(s[0]*L,0,0));const ring=s=>{const z=s[0]*L,a=s[1]*w;return[[-a,s[4],z],[-a*.9,s[3],z],[0,s[2],z],[a*.9,s[3],z],[a,s[4],z]];};
 const R=S.map(ring);
 const bande=(pa,pb,mat,c)=>{const P=[],I=[];for(let i=0;i<pa.length;i++){P.push(...pa[i],...pb[i]);if(i){const k=(i-1)*2;I.push(k,k+2,k+1,k+1,k+2,k+3);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();b.add(g,mat,c);};
 const ligne=i=>R.map(r=>r[i]);
 bande(ligne(1),ligne(0),'paint',col);bande(ligne(2),ligne(1),'dark',dk);bande(ligne(3),ligne(2),'dark',dk);bande(ligne(4),ligne(3),'paint',col);
 const t=R[0];for(const[i,j,k]of[[0,2,1],[0,3,2],[0,4,3]]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...t[i],...t[j],...t[k]],3));g.computeVertexNormals();b.add(g,'paint',col);}
 /* pont avant, plats-bords et plancher */
 const av=R.slice(3);bande(av.map(r=>r[0]),av.map(r=>[0,r[0][1]+.08,r[0][2]]),'paint',col);bande(av.map(r=>[0,r[4][1]+.08,r[4][2]]),av.map(r=>r[4]),'paint',col);
 const ar=R.slice(0,4),dedans=r=>[r[0][0]*.76,r[0][1],r[0][2]];
 bande(ar.map(r=>r[0]),ar.map(dedans),'white');bande(ar.map(r=>{const p=dedans(r);return[-p[0],p[1],p[2]];}),ar.map(r=>r[4]),'white');
 bande(ar.map(r=>[r[0][0]*.76,.3,r[0][2]]),ar.map(r=>[-r[0][0]*.76,.3,r[0][2]]),'wood');
 for(const s of[-1,1]){bande(ar.map(r=>[s*r[0][0]*.76,s<0?.3:.55,r[0][2]]),ar.map(r=>[s*r[0][0]*.76,s<0?.55:.3,r[0][2]]),'white');
  b.add(tube(R.map(r=>{const p=r[s<0?0:4];return[p[0],p[1]+.015,p[2]];}),.035,48),'chrome');}}
function bateau(b,col,dk,big){const L=big?3.2:2.1,w=big?1.2:.9;coque(b,col,dk,L,w);
 const pb=new T.CylinderGeometry(w*.72,w*.8,.42,28,1,true,-1.05,2.1);pb.scale(1,1,.6);b.add(pb,'glass',null,[0,.79,L*.1],[-.12,0,0],2);
 const cadre=[];for(let i=0;i<=10;i++){const a=-1.05+2.1*i/10;cadre.push([Math.sin(a)*w*.72,1.0,L*.1+Math.cos(a)*w*.43-.025]);}b.add(tube(cadre,.022,32),'chrome');
 for(const x of[-w*.36,w*.36]){b.add(profil([[-.28,.3],[.22,.3],[.22,.5,.26,.44],[-.14,.52],[-.2,.9,-.14,.6],[-.32,.9,-.26,.98]],w*.46,.08),'white',null,[x,0,-L*.22]);}
 b.add(profil([[-.22,.3],[.22,.3],[.22,.5],[-.22,.5]],w*1.4,.09),'seat',null,[0,0,-L*.68]);
 const volant=new T.TorusGeometry(.15,.022,8,24);b.add(volant,'black',null,[-w*.36,.78,L*.02],[-.4,0,0]);
 for(const x of big?[-.35,.35]:[0]){b.add(profil([[-.4,.5],[-.04,.52],[0,.86,.06,.74],[-.22,.98,-.04,.98],[-.44,.82,-.44,.98]],.34,.12),'black',null,[x,0,-L]);b.add(cyl(.045,.75),'alu',null,[x,.18,-L-.18]);b.add(cyl(.17,.02,3),'chrome',null,[x,-.18,-L-.26],Z);}
 for(const s of[-1,1])b.add(new T.BoxGeometry(.015,.045,L*1.15),'glow',big?'#23e6ff':'#ffffff',[s*w*.975,.34,-L*.38],[0,0,0],1);}

function kart(b,col,dk){
 b.add(profil([[-.8,.17],[.72,.17],[.72,.23],[-.8,.23]],.82,.025),'black');
 b.add(profil([[.48,.17],[.98,.19],[.96,.3,1.04,.26],[.5,.46,.78,.34],[.46,.3]],.5,.12),'paint',col);
 for(const s of[-1,1]){b.add(profil([[-.34,.19],[.34,.19],[.34,.36,.44,.3],[-.28,.38],[-.34,.19,-.42,.3]],.24,.1),'paint',col,[s*.47,0,0]);b.add(new T.BoxGeometry(.01,.035,.46),'white',null,[s*.592,.3,0]);}
 b.add(profil([[-.5,.22],[-.04,.22],[-.04,.34,0,.3],[-.34,.34],[-.5,.82,-.4,.42],[-.62,.8,-.56,.88],[-.56,.34,-.62,.5]],.46,.09),'seat');
 b.add(profil([[-.88,.2],[-.6,.2],[-.6,.48,-.56,.4],[-.84,.5],[-.88,.2,-.94,.36]],.34,.07),'alu',null,[.16,0,0]);
 b.add(tube([[-.2,.2,.62],[-.08,.44,.44],[0,.6,.27]],.022,8),'chrome');b.add(new T.TorusGeometry(.15,.024,8,24),'black',null,[0,.62,.25],[-.55,0,0]);
 b.add(tube([[-.52,.24,.88],[-.3,.24,1.06],[.3,.24,1.06],[.52,.24,.88]],.035,24),'chrome');b.add(tube([[-.5,.28,-.86],[-.3,.3,-.98],[.3,.3,-.98],[.5,.28,-.86]],.035,24),'chrome');
 b.add(tube([[-.14,.24,-.8],[-.18,.3,-1.0]],.035,6),'alu');
 return[[-.6,.22,.65,1,.22,.2],[.6,.22,.65,1,.22,.2],[-.6,.22,-.65,0,.22,.26],[.6,.22,-.65,0,.22,.26]];}

const DIM={scooter:[1.8,.7,{x:0,y:.12,z:-.3}],moto:[2.2,.8,{x:0,y:.16,z:-.44}],kart:[1.9,1.3,{x:0,y:-.2,z:-.2}]};
function monter(g,v,def,color,mats){const big=def.id==='eclair',d=def.type==='boat'?[big?6.4:4.2,big?2.4:1.8,{x:big?-.43:-.32,y:.3,z:big?-.18:-.12}]:DIM[def.type];if(!d)return;
 v.len=d[0];v.wid=d[1];v.seat=Object.assign({},d[2]);
 const k=def.id+'|'+color;let m=CACHE.get(k);
 if(!m){const b=lot(),col=new T.Color(color),dk='#'+col.clone().multiplyScalar(.45).getHexString();
  const roues=def.type==='scooter'?scooter(b,color,dk):def.type==='moto'?moto(b,color,dk):def.type==='kart'?kart(b,color,dk):(bateau(b,color,dk,big),[]);
  m={geo:b.L.map(fusion),roues:roues.map(q=>({q,geo:roue(q[4],q[5])}))};CACHE.set(k,m);}
 m.geo.forEach((geo,i)=>{if(!geo)return;const me=new T.Mesh(geo,mats[i]);if(i===2)me.renderOrder=2;g.add(me);});
 if(m.roues.length){v.wheels=[];v.wheelR=m.roues[0].q[4];for(const{q,geo}of m.roues){const pivot=new T.Group(),spin=new T.Group();pivot.position.set(q[0],q[1],q[2]);spin.add(new T.Mesh(geo,mats[0]));pivot.add(spin);g.add(pivot);v.wheels.push({pivot,spin,front:!!q[3]});}}}
return monter;
})();
