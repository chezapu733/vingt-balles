/* Kit d'architecture (centre ancien de Chambéry et immeubles de pierre), posable le long de n'importe quel mur.
   Modules modélisés et cuits par tools/bati.py (assets/bati.bin, bati_ao, bati_nor), affichés en instances
   avec deux niveaux de détail : le nombre d'appels de dessin ne dépend pas du nombre d'immeubles.

   ---------------------------------------------------------------- API (tout en mètres, plan du jeu x, z)
   G.bati.facade(ax,az, bx,bz, o)   un mur d'immeuble du point a au point b. La rue est À DROITE quand on va
                                    de a vers b (carte nord en haut). N'importe quel angle. Renvoie {haut, toit}.
   G.bati.ilot(points, o)           immeuble fermé sur un polygone [[x,z],…] (sens indifférent) : façades,
                                    angles raccordés, chaînes d'angle, toit fermé, collisions.
   G.bati.rangee(ax,az, bx,bz, prof, maisons)
                                    rangée de maisons mitoyennes de profondeur prof, rue à droite de a vers b ;
                                    maisons = [{l: largeur, …options d'ilot}] (la dernière prend le reste).
                                    Les murs mitoyens ne sont pas dessinés. rdcBout : rez-de-chaussée des pignons.
   G.bati.objet(nom, x, z, o)       mobilier : lampadaire, applique, potelet, barriere (2 m selon x), table,
                                    chaise, feu, platane. o = {y, ry, s, c, c2}. Pas de collision (à la charge
                                    de l'appelant).
   G.bati.finir(scene)              à appeler une fois, après toutes les poses.
   G.bati.maj(camera)               à chaque image : niveaux de détail et tri des instances.

   Options d'une façade (toutes facultatives) :
     style    'italien' (enduit coloré, volets, avant-toit, ardoise) | 'pierre' (pierre claire, balcons filants,
              mansarde en zinc) | 'arcades' (portiques au rez-de-chaussée, étages italiens)
     etages   nombre d'étages au-dessus du rez-de-chaussée (3 par défaut)
     couleur  enduit ou pierre (#rrggbb) ; couleur2 : volets, devantures
     toit     'ardoise' | 'mansarde' | 'plat' | 'aucun' (par défaut selon le style)
     rdc      liste de modules de rez-de-chaussée, ou fonction (travée, nombre) -> nom
     stores   part des boutiques avec un store (0 à 1) ; enseignes : false pour les retirer
     graine   entier : même graine = même immeuble
     collision false pour ne pas créer de volumes
     angle0, angle1  cotangente du demi-angle aux extrémités, pour raccorder les moulures (1 = angle droit)
   Options propres à ilot : tourelle (indice du sommet qui reçoit une tourelle d'angle), chaines (false pour
   les retirer). */
'use strict';
G.bati=(()=>{
const T=THREE,H=3.1,HR=4.2,W=3;
const MAT={ENDUIT:0,PIERRE:1,BOIS_BLANC:2,PEINT:3,VITRE:4,VITRINE:5,ZINC:6,ARDOISE:7,FER:8,TOILE:9,TERRE:10,BOIS:11,RIDEAU:12,BETON:13,LAMPE:20,FEU_R:21,FEU_V:22,FERRON:30,FEUILLE:31,ENSEIGNE:32};
let geos=null,photoOk=false;const poses={};let meshes=[],mat=null,depth=null;
const TOITS={mansarde:{h:2.9,recul:3.2},ardoise:{h:3.2,recul:2.9}};

/* ---------- lecture de bati.bin ---------- */
function lire(buf){const dv=new DataView(buf),n=dv.getUint32(0,true),J=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),b=4+n;geos={};
 for(const nom in J)geos[nom]=J[nom].map(l=>{const g=new T.BufferGeometry();
  const p=new Int16Array(buf,b+l.p,l.nv*3),pos=new Float32Array(l.nv*3);for(let i=0;i<pos.length;i++)pos[i]=p[i]/1000;
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buf,b+l.n,l.nv*4).slice(),4,true));
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(buf.slice(b+l.u,b+l.u+l.nv*8)),2));g.setAttribute('aMat',new T.BufferAttribute(new Uint8Array(buf,b+l.m,l.nv).slice(),1));
  g.setIndex(new T.BufferAttribute(new Uint16Array(buf.slice(b+l.i,b+l.i+l.ni*2)),1));return g;});
 photoGeos();photoOk=true;}

/* ---------- façade photographiée (tools/photo.py) : géométrie calquée sur l'image, cotes en pixels de l'original ----------
   34 modules remplacés par quelques triangles : étage (2 travées au choix), arcade de pierre avec galerie, corniche. */
function photoGeos(){const AW=1024,AH=608,uvA=(x,y)=>[x/AW,1-y/AH];
 const G_=()=>({p:[],n:[],u:[],m:[],i:[]});
 const tri=(g,pts,uvs,nor,mat)=>{const n0=g.p.length/3;pts.forEach((p,k)=>{g.p.push(p[0],p[1],p[2]);g.n.push(nor[0],nor[1],nor[2]);g.u.push(uvs[k][0],uvs[k][1]);g.m.push(mat);});for(let k=1;k<pts.length-1;k++)g.i.push(n0,n0+k,n0+k+1);};
 const fin=g=>{const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(g.p,3));q.setAttribute('normal',new T.Float32BufferAttribute(g.n,3));q.setAttribute('uv',new T.Float32BufferAttribute(g.u,2));q.setAttribute('aMat',new T.Float32BufferAttribute(g.m,1));q.setIndex(g.i);return[q,q];};
 const rect=(g,x0,x1,y0,y1,z,a,b,mat)=>tri(g,[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],[uvA(a[0],b[1]),uvA(a[1],b[1]),uvA(a[1],b[0]),uvA(a[0],b[0])],[0,0,1],mat);
 /* étage : une travée de la photo (3 m de module x 3,1 m) */
 let g=G_();rect(g,0,3,0,H,.02,[0,512],[0,280],33);geos.photo_etage=fin(g);
 g=G_();rect(g,0,3,0,1,.1,[512,1024],[280,400],33);geos.photo_corniche=fin(g);
 /* arcade : contour tracé sur la photo (travée de 368 à 676, sol à 752, bandeau à 558, arc surbaissé) */
 const X=px=>(px-368)/308*3,Y=py=>(752-py)/194*HR,uvS=(px,py)=>uvA((px-368)/308*512,280+(py-558)/194*322);
 const arc=[];for(let k=0;k<=16;k++){const t=Math.PI*k/16;arc.push([522-108*Math.cos(t),665-66*Math.sin(t)]);}
 const contour=[[368,752],[414,752],...arc,[630,752],[676,752],[676,558],[368,558]];
 const faces=T.ShapeUtils.triangulateShape(contour.map(([a,b])=>new T.Vector2(X(a),Y(b))),[]);
 const devant=(g,z,sens,mat)=>{for(const f of faces){let t=f.map(i=>contour[i]);const P=t.map(([a,b])=>[X(a),Y(b)]);
   const cr=(P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[1][1]-P[0][1])*(P[2][0]-P[0][0]);if((cr>0)!==(sens>0))t=[t[0],t[2],t[1]];
   tri(g,t.map(([a,b])=>[X(a),Y(b),z]),t.map(([a,b])=>uvS(a,b)),[0,0,sens],mat);}};
 const pierre=[uvS(374,730),uvS(410,730),uvS(410,690),uvS(374,690)];
 const galerie=(g)=>{devant(g,0,1,33);devant(g,-.6,-1,35);const h=Y(665),a=X(414),b=X(630);
  tri(g,[[a,0,0],[a,0,-.6],[a,h,-.6],[a,h,0]],pierre,[1,0,0],35);tri(g,[[b,0,-.6],[b,0,0],[b,h,0],[b,h,-.6]],pierre,[-1,0,0],35);
  for(let k=0;k<arc.length-1;k++){const p=[X(arc[k][0]),Y(arc[k][1])],q=[X(arc[k+1][0]),Y(arc[k+1][1])],l=Math.hypot(q[0]-p[0],q[1]-p[1]);
   tri(g,[[p[0],p[1],0],[p[0],p[1],-.6],[q[0],q[1],-.6],[q[0],q[1],0]],pierre,[(q[1]-p[1])/l,-(q[0]-p[0])/l,0],35);}};
 g=G_();galerie(g);geos.photo_arc=fin(g);
 g=G_();galerie(g);
 tri(g,[[0,0,-3],[3,0,-3],[3,3.9,-3],[0,3.9,-3]],[uvS(414,752),uvS(630,752),uvS(630,600),uvS(414,600)],[0,0,1],36);
 tri(g,[[0,3.9,-3],[3,3.9,-3],[3,3.9,-.6],[0,3.9,-.6]],[uvS(440,712),uvS(462,712),uvS(462,690),uvS(440,690)],[0,-1,0],35);
 geos.photo_arcade=fin(g);}

/* ---------- textures ---------- */
function photo(nom,repli,o){const im=G.assets.img(nom);let t;if(im)t=new T.Texture(im);else{const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');g.fillStyle=repli;g.fillRect(0,0,4,4);t=new T.CanvasTexture(c);}
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(o&&o.srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;}
const NOMS=['CAFÉ DES ÉLÉPHANTS','BOULANGERIE','FROMAGERIE DES BAUGES','LIBRAIRIE DUCALE','BRASSERIE DU CHÂTEAU','OPTIQUE','FLEURS & PLANTES','PHARMACIE','CHOCOLATS DE SAVOIE','MERCERIE','TABAC · PRESSE','PIZZERIA LUCCA','COIFFEUR','HORLOGERIE','LA GRENOUILLE VERTE','ATELIER 73'];
function enseignes(){const c=document.createElement('canvas');c.width=1024;c.height=704;const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';
 NOMS.forEach((n,i)=>{const x=(i%2)*512,y=Math.floor(i/2)*88;g.fillStyle=['#14251d','#1d1a17','#2a1416','#111a2a','#e8dfc8'][i%5];g.fillRect(x,y,512,88);
  g.fillStyle=i%5===4?'#2a1d10':'#dcc188';g.font='600 40px Georgia,"Times New Roman",serif';g.fillText(n,x+256,y+46,470);});
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}

/* ---------- matière unique du kit ---------- */
function matieres(){
 const RU=G.render.U,U={uAOb:{value:photo('bati_ao','#ffffff')},uNorB:{value:photo('bati_nor','#8080ff')},uFer:{value:photo('bati_fer','#000000')},uEnd:{value:photo('bati_enduit','#bebebe')},
  uFeu:{value:photo('feuilles','#4a6a3a',{srgb:true})},uAlt:{value:G.relief.texAlt()},uSig:{value:enseignes()},uInt:{value:photo('interieurs','#6a5a48',{srgb:true})},
  uPho:{value:photo('photo_facade','#c9a66a',{srgb:true})},uPhoM:{value:photo('photo_masque','#000000')}};
 const VS='attribute float aMat;attribute vec3 aTint2;attribute vec4 aInfo2;varying float vMat;varying vec3 vT2,vW,vL,vNw;varying vec2 vUvA;varying vec4 vI2;\n';
 /* vent : le feuillage (matière 31) ondule, le bord des stores (aVent) bat */
 const VENT='uniform float uTime,uVent;attribute float aVent;\n';
 const COUPE=`#include <begin_vertex>
  if(aInfo2.x>-50.)transformed.x=max(transformed.x,-transformed.z*aInfo2.x);
  if(aInfo2.y>-50.)transformed.x=min(transformed.x,3.+transformed.z*aInfo2.y);
  {float ph=instanceMatrix[3].x*.23+instanceMatrix[3].z*.17;
   if(aMat>30.5&&aMat<31.5){float w=uTime*1.6+ph;transformed.x+=(sin(w)+.4*sin(w*2.7+transformed.y))*.055*uVent;transformed.z+=sin(w*.8+1.7)*.04*uVent;transformed.y+=sin(uTime*6.+transformed.x*5.1+transformed.y*4.3+transformed.z*3.7)*.018*uVent;}
   transformed.y+=aVent*sin(uTime*(3.+uVent*3.)+ph*7.+transformed.x*2.)*.045*uVent;}`;
 mat=new T.MeshStandardMaterial({roughness:1,metalness:0,side:T.FrontSide});
 mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U,{uSkyA:RU.uSkyA,uSkyB:RU.uSkyB,uSkyK:RU.uSkyK,uSkyRot:RU.uSkyRot,uSkyTint:RU.uSkyTint,uHor:RU.uHor,uDore:RU.uDore,uSoleil:RU.uSoleil,uNight:RU.uNight,uTime:RU.uTime,uSunC:RU.uSunC,uWet:RU.uWet,uVent:RU.uVent});
  sh.vertexShader=VENT+VS+sh.vertexShader.replace('#include <begin_vertex>',COUPE).replace('#include <project_vertex>',`#include <project_vertex>
   vMat=aMat;vT2=aTint2;vUvA=uv;vI2=aInfo2;vL=transformed;
   {mat4 M=modelMatrix*instanceMatrix;vW=(M*vec4(transformed,1.)).xyz;vec3 ax=M[0].xyz,az=M[2].xyz;
    vNw=normalize(ax/dot(ax,ax)*objectNormal.x+vec3(0.,1.,0.)*objectNormal.y+az/dot(az,az)*objectNormal.z);}`);
  sh.fragmentShader=`uniform sampler2D uAlt,uAOb,uNorB,uFer,uEnd,uFeu,uSig,uInt,uPho,uPhoM;uniform float uNight,uWet;uniform vec3 uSunC;varying float vMat;varying vec3 vT2,vW,vL,vNw;varying vec2 vUvA;varying vec4 vI2;
  float bh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  `+G.render.SKY_GLSL+sh.fragmentShader
   .replace('#include <color_fragment>',`
   float m=floor(vMat+.5),hs=vW.y-texture2D(uAlt,(vW.xz/10.+.5)/161.).r;vec3 Nw=normalize(vNw)*(gl_FrontFacing?1.:-1.);
   vec3 Tw=abs(Nw.y)>.95?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),Nw)),V=normalize(vW-cameraPosition);
   float u=dot(vW,Tw),carte=step(29.,m)+step(m,-1.),ao=carte>.5?1.:texture2D(uAOb,vUvA).r;
   vec3 tint=vec3(1.),tint2=vT2,c=vec3(.5),lueur=vec3(0.);
   #ifdef USE_COLOR
    tint=vColor.rgb;
   #endif
  float rugo=.85,metal=0.;
   float grain=texture2D(uEnd,vec2(u,vW.y)*.42).r,large=texture2D(uEnd,vec2(u*.06+vI2.z,vW.y*.045)).r;
   /* salissures : coulures sous les reliefs et pied des murs */
   float coul=texture2D(uEnd,vec2(u*.55,vW.y*.05)).r,sale=1.-.16*smoothstep(.5,.85,1.-coul)-.2*(1.-smoothstep(.0,1.1,hs));
   if(m<.5){c=tint*(.7+.55*grain)*(.72+.5*large)*sale;rugo=.92;
     if(vI2.w>.5){ /* pierre de taille : assises et joints */ float r=floor(vW.y/.44),bl=(u+mod(r,2.)*.55)/1.12;float jy=abs(fract(vW.y/.44)-.5)*.44,jx=abs(fract(bl)-.5)*1.12,px=max(fwidth(vW.y),.004);
       float j=max(smoothstep(.212-px,.212+px*.5,jy),smoothstep(.552-px,.552+px*.5,jx));c*=(.86+.26*bh(vec2(floor(bl),r)))*(1.-.34*j*clamp(.012/px,.3,1.));}}
   else if(m<1.5){c=mix(vec3(.68,.58,.42),tint,.25)*(.72+.45*grain)*(.8+.35*large)*sale;rugo=.8;}
   else if(m<2.5){c=vec3(.8,.75,.63);rugo=.45;}
   else if(m<3.5){c=tint2*(.88+.24*grain);rugo=.45;}
   else if(m<6.){ /* vitres : une pièce derrière, le ciel et la rue d'en face devant */
     float boutique=step(4.5,m);vec2 sz=boutique>.5?vec2(3.,3.6):vec2(3.,3.1);float fy=boutique>.5?vL.y:vL.y;
     vec2 cell=vec2(floor(vI2.z*997.)+floor(vL.x/3.),floor(fy/sz.y)+floor(vI2.z*31.));float h1=bh(cell),h2=bh(cell+31.7);
     vec2 p=vec2(fract(u/sz.x+h2),fract(fy/sz.y));
     vec3 d=vec3(dot(V,Tw)/sz.x,V.y/sz.y,max(-dot(V,Nw),.04)/sz.x);
     vec3 t3=vec3((d.x>0.?1.-p.x:-p.x)/(abs(d.x)<1e-4?1e-4:d.x),(d.y>0.?1.-p.y:-p.y)/(abs(d.y)<1e-4?1e-4:d.y),.9/d.z);
     vec3 hit=vec3(p,0.)+d*min(t3.x,min(t3.y,t3.z));vec2 iu=clamp((hit.xy-.5)/(1.+hit.z*.95)+.5,.01,.99);
     float n=floor(h2*7.99)+(boutique>.5?0.:8.);vec2 at=vec2(mod(n,4.),floor(n/4.));
     vec3 room=textureGrad(uInt,vec2((at.x+iu.x)*.25,1.-(at.y+1.-iu.y)*.25),dFdx(vec2(u,fy))*.05,dFdy(vec2(u,fy))*.05).rgb*(1.-.3*hit.z);
     if(boutique>.5){lueur=room*vec3(1.45,1.0,.6)*(1.75+.7*uNight)+vec3(.09,.05,.018);}
     else{float lit=step(1.-(.07+.3*uNight),h1);lueur=room*(.05+lit*vec3(1.2,.85,.5)*(.55+.8*uNight));
       float rideau=smoothstep(.5,.55,bh(cell+9.))*step(abs(fract(vL.x/3.)-.5),.2);lueur=mix(lueur,vec3(.11,.1,.085)*(1.-uNight*.8),rideau*step(.45,abs(fract(vL.x/3.)-.5)*3.));}
     vec3 R=reflect(V,Nw);vec3 ref=skyDir(R);float an=atan(R.z,R.x),toits=.06+.25*bh(vec2(floor(an*9.),3.))+.06*sin(an*23.);
     ref=mix(ref,vec3(.075,.062,.05)*(1.-uNight*.8),(1.-smoothstep(toits-.03,toits+.03,R.y))*.9);
     float fr=pow(1.-clamp(dot(-V,Nw),0.,1.),4.),F=(boutique>.5?.05:.24+.2*bh(cell+3.))+.7*fr;
     lueur=lueur*(1.-F*.7)+ref*F;c=vec3(.004,.006,.009);rugo=.55;}
   else if(m<6.5){c=vec3(.13,.16,.2)*(.82+.36*large)*(.9+.2*grain);rugo=.42;metal=.55;}
   else if(m<7.5){float r=floor(vW.y/.15),a=fract(u/.24+mod(r,2.)*.5),px=fwidth(vW.y)/.15;c=vec3(.11,.12,.14)*(.7+.65*bh(vec2(floor(u/.24+mod(r,2.)*.5),r)))*(.85+.3*large);
     c*=1.-.45*clamp(1.-px,0.,1.)*max(1.-smoothstep(0.,.22,fract(vW.y/.15)),1.-smoothstep(0.,.08,a));rugo=.5;metal=.15;}
   else if(m<8.5){c=vec3(.011,.012,.014);rugo=.42;metal=.4;}
   else if(m<9.5){c=tint2*(.9+.2*grain)*(vI2.w>.5?mix(1.,1.9,step(.5,fract(u*2.2))):1.);rugo=.9;}
   else if(m<10.5){c=vec3(.38,.13,.055)*(.8+.4*grain);rugo=.9;}
   else if(m<11.5){c=vec3(.15,.08,.036)*(.6+.8*texture2D(uEnd,vec2(u*4.,vW.y*.6)).r);rugo=.65;}
   else if(m<12.5){c=vec3(.19,.2,.21)*(.75+.5*large)*sale;rugo=.45;metal=.6;}
   else if(m<13.5){c=vec3(.33,.31,.27)*(.55+.65*grain)*sale;rugo=.9;}
   else if(m<20.5){c=vec3(.2,.12,.05);lueur=vec3(2.6,1.45,.55)*(.8+uNight);}
   else if(m<22.5){c=vec3(.01);lueur=m<21.5?vec3(2.2,.09,.03):vec3(.02,.07,.035);}
   else if(m<30.5){vec4 f=texture2D(uFer,vUvA);if(f.a<.42)discard;c=vec3(.011,.012,.015);rugo=.45;metal=.4;}
   else if(m<31.5){vec4 f=texture2D(uFeu,vUvA);if(f.a<.5)discard;c=f.rgb*tint*(.8+.5*bh(floor(vW.xz*1.7)));rugo=.75;
     float dos=pow(max(dot(V,uSoleil),0.),2.);lueur=c*uSunC*(vec3(1.3,1.15,.35)*(dos*.34+.045))*(1.-uNight);}
   else if(m<32.5){float n=floor(vI2.z*15.99);vec2 at=vec2(mod(n,2.),floor(n/2.));vec4 f=texture2D(uSig,vec2((at.x+vUvA.x)*.5,1.-(at.y+1.-vUvA.y)*.125));c=f.rgb;rugo=.4;lueur=f.rgb*(.12+.5*uNight);}
   else{ /* façade photographiée : l'enduit (masque) prend la couleur de l'immeuble */
     /* variantes par maison : 1 persiennes fermées, 2 sans volets et encadrements peints, 3 bandeaux d'étage */
     vec2 pu=vUvA;bool etage=pu.y>1.-279./608.;if(etage&&fract(vI2.z*7.31)>.5)pu.x+=.5;
     float vr=floor(vI2.w+.5),demi=floor(pu.x*2.),X=pu.x*1024.-demi*512.,Y=(1.-pu.y)*608.,vol=0.,cadre=0.;vec2 su=pu;
     if(etage){bool lame=abs(abs(X-256.)-87.5)<29.&&Y>5.&&Y<209.,fen=abs(X-256.)<57.&&Y>8.&&Y<206.;
       if(abs(vr-2.)<.5){if(lame)su.x+=(X<256.?-95.:95.)/1024.;if(abs(X-256.)<76.&&Y<218.&&!fen)cadre=1.;}
       else{if(lame)vol=1.;if(fen&&abs(vr-1.)<.5&&bh(vec2(floor(vI2.z*997.),3.))<.5){su.x=(demi*512.+143.+mod(X-200.,56.))/1024.;vol=1.;}}}
     c=textureGrad(uPho,su,dFdx(vUvA),dFdy(vUvA)).rgb;float lum=dot(c,vec3(.2126,.7152,.0722));
     vec3 tp=mix(tint,vec3(.642,.448,.237),.06);
     c=mix(c,tp*lum/.474,texture2D(uPhoM,su).r*(1.-vol));rugo=.85;
     if(vol>.5){c=vT2*clamp(lum/.17,0.,2.2);rugo=.5;}
     if(cadre>.5)c=vec3(.68,.62,.5)*(.72+.3*clamp(lum/.47,0.,1.5));
     if(vr>2.5&&etage&&Y>262.)c=vec3(.62,.56,.45)*(.6+.7*grain);
     /* la nuit, des fenêtres s'allument, pas toutes de la même couleur */
     if(etage&&vol<.5&&abs(X-256.)<55.&&Y>12.&&Y<140.){float h=bh(vec2(floor(vI2.z*997.)+demi,7.));
       if(h<.34)lueur=mix(vec3(1.5,.86,.36),vec3(1.05,1.,.86),step(.27,h))*(.35+1.3*lum)*uNight*(1.-step(abs(X-256.),2.5));}
     if(m>34.5&&m<35.5)c*=.62;if(m>35.5)lueur=c*uNight*2.6;}
   if(carte<.5){c*=mix(1.,ao,.68);lueur*=mix(1.,ao,.4);}
   diffuseColor.rgb=c;`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(rugo,.35,uWet*.3);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
   .replace('#include <normal_fragment_maps>',`
   if(m>30.5&&m<31.5){vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);normal=normalize(mix(normal*(gl_FrontFacing?1.:-1.),up,.55));}
   else if(carte<.5&&vUvA.x<.998&&m<20.){vec3 nm=texture2D(uNorB,vUvA).xyz*2.-1.;vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vUvA),s1=dFdy(vUvA);
     vec3 q1p=cross(q1,normal),q0p=cross(normal,q0),tg=q1p*s0.x+q0p*s1.x,bt=q1p*s0.y+q0p*s1.y;float det=max(dot(tg,tg),dot(bt,bt));
     if(det>1e-20){float sc=inversesqrt(det);normal=normalize(tg*(nm.x*sc)+bt*(nm.y*sc)+normal*nm.z);}}`)
   .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=lueur;
   totalEmissiveRadiance+=diffuseColor.rgb*uNight*(vec3(.05,.065,.12)+vec3(.22,.14,.08)*exp(-max(0.,vW.y-texture2D(uAlt,(vW.xz/10.+.5)/161.).r)/9.));
   /* lumière renvoyée par la rue ensoleillée sur le bas des façades */
   totalEmissiveRadiance+=diffuseColor.rgb*vec3(.17,.115,.066)*exp(-max(0.,vW.y-texture2D(uAlt,(vW.xz/10.+.5)/161.).r)/11.)*(1.-uNight);`);};
 mat.customProgramCacheKey=()=>'bati';G.render.suivre(mat,.9);
 depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
 depth.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U,{uTime:RU.uTime,uVent:RU.uVent});
  sh.vertexShader=VENT+'attribute float aMat;attribute vec4 aInfo2;varying float vMat;varying vec2 vUvA;\n'+sh.vertexShader.replace('#include <begin_vertex>',COUPE+'\nvMat=aMat;vUvA=uv;');
  sh.fragmentShader='uniform sampler2D uFer,uFeu;varying float vMat;varying vec2 vUvA;\n'+sh.fragmentShader.replace('void main() {','void main() {\n if(vMat>29.5&&vMat<30.5){if(texture2D(uFer,vUvA).a<.42)discard;}else if(vMat>30.5&&vMat<31.5){if(texture2D(uFeu,vUvA).a<.5)discard;}');};
 depth.customProgramCacheKey=()=>'batiProf';}

/* ---------- poses ---------- */
const teintes=new Map();const col=h=>{let c=teintes.get(h);if(!c){c=new T.Color(h);teintes.set(h,c);}return c;};
function poser(nom,m,c,c2,kL,kR,seed,style,cx,cz){m.elements[13]+=G.carte.dy(m.elements[12],m.elements[14]);(poses[nom]||(poses[nom]=[])).push({m,c,c2,i:[kL,kR,seed,style],x:cx,z:cz,hab});}
let hab=0;/* 1 : habillage posé devant une maison de la carte, visible moins loin */
const BLANC=()=>col('#ffffff');
function objet(nom,x,z,o){o=o||{};const s=o.s||1,m=new T.Matrix4().compose(new T.Vector3(x,o.y===undefined?.1:o.y,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),o.ry||0),new T.Vector3(s,s,s));
 poser(nom,m,o.c?col(o.c):BLANC(),o.c2?col(o.c2):BLANC(),-99,-99,o.graine===undefined?Math.abs(Math.sin(x*12.9+z*78.2))%1:o.graine,o.style||0,x,z);}
const PALETTE={italien:['#d9a05b','#d98a6c','#e2bd6f','#c96f52','#e6cfa0','#dba48c','#b9b48a','#e8b98a','#cf8a3f'],pierre:['#d4b888','#dcc498','#cbab7a','#d6bc8e'],arcades:['#dcc9a0','#d9ae72','#cfc2a6','#d8a98a','#e0c588']};
const PEINTURES={italien:['#4c6b5a','#6a7f8c','#7a3b34','#3f4f66','#8a8f7a','#2f5f55','#5a3f36'],pierre:['#10291f','#241a15','#3a0f12','#0f1a30','#1c1c1e'],arcades:['#241a15','#10291f','#3a0f12','#0f1a30']};
const TOILES=['#1f5a3c','#8c2a24','#b0582a','#1d3a63','#6d1f2e','#c8b890'];
const RDC={italien:['rdc_boutique','rdc_boutique','rdc_porte_vitree','rdc_porte','rdc_fenetre'],pierre:['rdc_boutique','rdc_boutique','rdc_porte_vitree','rdc_boutique','rdc_porte','rdc_rideau'],arcades:['arcade']};

function facade(ax,az,bx,bz,o){o=o||{};hab=o.habillage?1:0;const base=o.base||0,ey=o.ey||1;const style=o.style||'italien',len=Math.hypot(bx-ax,bz-az);if(len<1)return{haut:0};
 const R=rng(o.graine===undefined?Math.floor(Math.abs(ax*73.1+az*19.7+bx*7.3+bz))+1:o.graine+1);
 const tx=(bx-ax)/len,tz=(bz-az)/len,nx=-tz,nz=tx,nb=Math.max(1,Math.round(len/W)),bw=len/nb,sx=bw/W,ne=o.etages===undefined?3:o.etages;
 const toit=o.toit||(style==='pierre'?'mansarde':'ardoise'),pierre=style==='pierre'?1:0,seed=R();
 const c=col(o.couleur||PALETTE[style][R()*PALETTE[style].length|0]),c2=col(o.couleur2||PEINTURES[style][R()*PEINTURES[style].length|0]),toile=col(o.toile||TOILES[R()*TOILES.length|0]),rayee=R()<.25?1:0;
 const k0=o.angle0===undefined?-99:o.angle0/sx,k1=o.angle1===undefined?-99:o.angle1/sx;
 const mettre=(nom,k,y,sy,d,coul,coul2,st)=>{const u=k*bw,x=ax+tx*u+nx*(d||0),z=az+tz*u+nz*(d||0);
  const m=new T.Matrix4().set(tx*sx,0,nx,x, 0,(sy||1)*ey,0,base+y*ey, tz*sx,0,nz,z, 0,0,0,1);
  poser(nom,m,coul||c,coul2||c2,k===0?k0:-99,k===nb-1?k1:-99,(seed+k*.0731+y*.0137)%1,st===undefined?pierre:st,x+tx*bw/2,z+tz*bw/2);};
 const rdc=o.rdc||RDC[style],haut=HR+ne*H;let ens=R()*16|0;
 /* façade photo : ses propres travées, larges comme sur l'image (environ 5,4 m) */
 const img=style!=='pierre'&&o.photo!==false&&photoOk,arcP=img&&style==='arcades'&&!o.rdc,np=Math.max(1,Math.round(len/(o.travee||5.4))),variante=o.variante||0,volets=o.volets?col(o.volets):c2,pw=len/np,px=pw/W;
 for(let k=0;k<nb;k++){
  const nom=o.sansRdc?'':typeof rdc==='function'?rdc(k,nb):rdc[R()*rdc.length|0];if(nom&&!(arcP&&nom==='arcade'))mettre(nom,k,0,1,0,o.socle?col(o.socle):c);
  if(k%2===0&&(nom==='rdc_boutique'||nom==='rdc_porte_vitree'||nom==='arcade'))lueurs.push([ax+tx*(k+.5)*bw+nx*1.4,az+tz*(k+.5)*bw+nz*1.4]);
  if((nom==='rdc_boutique'||nom==='rdc_porte_vitree')&&o.enseignes!==false){const m0=k;const u=m0*bw,x=ax+tx*u,z=az+tz*u,m=new T.Matrix4().set(tx*sx,0,nx,x, 0,ey,0,base, tz*sx,0,nz,z, 0,0,0,1);
   poser('enseigne',m,c,c2,-99,-99,((ens+k)%16+.5)/16,0,x+tx*bw/2,z+tz*bw/2);}
  if((nom==='rdc_boutique'||nom==='rdc_porte_vitree')&&R()<(o.stores===undefined?.45:o.stores))mettre('store',k,0,1,0,c,toile,rayee);
  if(nom==='arcade'&&k===0&&!arcP)mettre('chaine_g',0,0,HR/H,.02);
  for(let e=0;e<ne&&!img;e++){const y=HR+e*H;let n;
   if(style==='pierre')n=e===0||e===ne-1&&ne>2?'et_balcon':e===1?'et_hauss':k%2?'et_hauss_fronton':'et_hauss_simple';
   else{const t=R();n=e===0&&t<.3?'et_italien_balcon':t<.14?'et_italien_ferme':t<.36?'et_italien_mi':t<.42?'et_italien_balcon':'et_italien';}
   mettre(n,k,y,1);}
  if(toit==='mansarde'){mettre('corniche',k,haut,1);mettre((k+(seed*7|0))%3===2?'mansarde_plein':'mansarde',k,haut+.5,1);}
  else if(toit==='ardoise'){mettre('avant_toit',k,haut,1);mettre(R()<.28?'toit_lucarne':'toit_ardoise',k,haut+.34,1);}
  else if(toit==='plat')mettre('corniche',k,haut,1);
  if(toit!=='aucun'&&toit!=='plat'&&k%3===1)mettre('cheminee',k,haut+(toit==='mansarde'?2.2:1.5),1,-2.1);
 }
 if(img){const m0=o.angle0===undefined?-99:o.angle0/px,m1=o.angle1===undefined?-99:o.angle1/px,avant=hab;hab=0;/* deux triangles par travée : visibles de loin */
  const pose=(nom,k,y,sy)=>{const u=k*pw,x=ax+tx*u,z=az+tz*u,m=new T.Matrix4().set(tx*px,0,nx,x, 0,sy*ey,0,base+y*ey, tz*px,0,nz,z, 0,0,0,1);
   poser(nom,m,c,volets,k===0?m0:-99,k===np-1?m1:-99,(seed+k*.137+y*.011)%1,variante,x+tx*pw/2,z+tz*pw/2);};
  for(let k=0;k<np;k++){if(arcP&&!o.sansRdc){pose('photo_arcade',k,0,1);if(k%2===0)lueurs.push([ax+tx*(k+.5)*pw+nx*1.4,az+tz*(k+.5)*pw+nz*1.4]);}
   for(let e=0;e<ne;e++)pose('photo_etage',k,HR+e*H,1);pose('photo_corniche',k,haut-.4,.85);}
  hab=avant;}
 /* appliques en fer sous les façades italiennes */
 if(style!=='arcades'&&o.appliques!==false)for(let k=2;k<nb;k+=4)mettre('applique',k,0,1,0,BLANC(),BLANC(),0);
 if(o.collision!==false){/* volumes orientés comme le mur (des boîtes droites débordaient en dents de scie) */
  const boite=(d0,d1,u0,u1,h)=>{const r=[];for(const[u,d]of[[u0,d0],[u1,d0],[u1,d1],[u0,d1]])r.push(ax+tx*u+nx*d,az+tz*u+nz*d);const v=G.world.addPoly([r],h);if(G.carte.fixe!==null)v.sol=G.carte.fixe;};
  /* les arcades ne sont ouvertes que là où le rez-de-chaussée en est fait : un pignon à boutiques est un mur plein */
  const arc=style==='arcades'&&!o.rdc;boite(arc?-4:-1.2,arc?-3:0,0,len,haut);
  const na=arcP?np:nb,wa=arcP?pw:bw,demi=arcP?.14*pw:.3;if(arc)for(let k=0;k<=na;k++)boite(-.55,0,k*wa-(k?demi:0),k*wa+(k<na?demi:0),HR);}
 hab=0;return{haut,toit:toit==='mansarde'?haut+.5+TOITS.mansarde.h:toit==='ardoise'?haut+.34+TOITS.ardoise.h:haut+.5};}

/* toits fermés : une dalle par îlot, fondues en un seul maillage à la fin */
const dalles=[],lueurs=[],emprises=[];
/* un îlot composé est posé à plat, au point le plus bas de son contour */
function ilot(pts,o){const CA=G.carte;if(CA.fixe!==null)return ilot_(pts,o);let lo=1e9;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];for(let t=0;t<1;t+=.25)lo=Math.min(lo,CA.alt(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t));}return CA.poser(lo,()=>ilot_(pts,o));}
function ilot_(pts,o){o=o||{};let P=pts.slice(),A=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];A+=a[0]*b[1]-b[0]*a[1];}if(A>0)P.reverse();
 const n=P.length,dir=i=>{const a=P[i%n],b=P[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l];};
 /* cotangente du demi-angle à chaque sommet */
 const cot=[];for(let i=0;i<n;i++){const d0=dir(i+n-1),d1=dir(i),c=-(d0[0]*d1[0]+d0[1]*d1[1]),th=Math.acos(clamp(c,-1,1));cot.push(clamp(1/Math.tan(th/2||1e-3),-2,3));}
 const style=o.style||'italien',ne=o.etages===undefined?3:o.etages,g=o.graine===undefined?Math.floor(Math.abs(P[0][0]*31+P[0][1]*17)):o.graine,R=rng(g+5);
 const couleur=o.couleur||PALETTE[style][R()*PALETTE[style].length|0],couleur2=o.couleur2||PEINTURES[style][R()*PEINTURES[style].length|0];let r=null;
 if(o.collision!==false){/* tout l'intérieur est plein : ni dos ouvert ni maison creuse. Sous les arcades, le portique reste ouvert sur 3 m */
  const arcs=P.map((a,i)=>style==='arcades'&&(o.faces?o.faces(a,P[(i+1)%n]):1)===1),r=[];
  for(let i=0;i<n;i++){const j=(i+n-1)%n,d0=dir(j),d1=dir(i),r0=arcs[j]?3:0,r1=arcs[i]?3:0,
    /* intersection des deux côtés rentrés (l'intérieur est à gauche de la façade vue de la rue) */
    m0=[d0[1],-d0[0]],m1=[d1[1],-d1[0]],det=m0[0]*m1[1]-m0[1]*m1[0],p=P[i];
   if(Math.abs(det)<.05)r.push(p[0]+m1[0]*Math.max(r0,r1),p[1]+m1[1]*Math.max(r0,r1));else r.push(p[0]+(r0*m1[1]-r1*m0[1])/det,p[1]+(m0[0]*r1-m1[0]*r0)/det);}
  const h=HR+ne*H,plein=G.world.addPoly([r],h,'bati');plein.sol=G.carte.fixe;emprises.push([r]);
  if(arcs.some(Boolean)){const voute=G.world.addPoly([P.flat()],h,'voute');voute.y0=HR;voute.sol=G.carte.fixe;}}
 for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],vue=o.faces?o.faces(a,b):1;if(!vue)continue;r=facade(a[0],a[1],b[0],b[1],Object.assign({},o,{couleur,couleur2,graine:g+i*13,angle0:cot[i],angle1:cot[(i+1)%n]},vue===2?{rdc:o.rdcBout||['rdc_boutique'],appliques:false}:{}));}
 if(o.chaines!==false)for(let i=0;i<n;i++){if(i===o.tourelle)continue;const d1=dir(i),d0=dir(i+n-1);
  for(let e=0;e<ne;e++){const y=HR+e*H;
   for(const[nom,d,u]of[['chaine_g',d1,0],['chaine_d',d0,-W]]){const x=P[i][0]+d[0]*u,z=P[i][1]+d[1]*u,m=new T.Matrix4().set(d[0],0,-d[1],x, 0,1,0,y, d[1],0,d[0],z, 0,0,0,1);poser(nom,m,col(couleur),col(couleur2),-99,-99,.5,0,P[i][0],P[i][1]);}}}
 const toit=o.toit||(style==='pierre'?'mansarde':'ardoise'),haut=HR+ne*H;
 if(toit!=='aucun'){const recul=TOITS[toit]?TOITS[toit].recul:.2,y=toit==='mansarde'?haut+.5+2.88:toit==='ardoise'?haut+.34+3.18:haut+.45;
  /* retrait du contour : chaque sommet glisse le long de la bissectrice */
  const Q=P.map((p,i)=>{const d1=dir(i),d0=dir(i+n-1),n0=[-d0[1],d0[0]],n1=[-d1[1],d1[0]],k=1+n0[0]*n1[0]+n0[1]*n1[1]||1;return[p[0]-(n0[0]+n1[0])/k*recul,p[1]-(n0[1]+n1[1])/k*recul];});
  dalles.push({Q,y:y+G.carte.fixe,c:toit==='ardoise'?7:6});}
 if(o.tourelle!==undefined){const p=P[o.tourelle%n],m=(y,s,sy)=>new T.Matrix4().set(s,0,0,p[0], 0,sy||1,0,y, 0,0,s,p[1], 0,0,0,1),c=col(couleur),c2=col(couleur2),st=style==='pierre'?1:0;
  for(let e=0;e<ne;e++)poser('tour_etage',m(HR+e*H,1),c,c2,-99,-99,.2+e*.1,st,p[0],p[1]);
  poser('tour_etage',m(haut,.96,.8),c,c2,-99,-99,.8,st,p[0],p[1]);poser('tour_toit',m(haut+H*.8,.98),c,c2,-99,-99,.3,st,p[0],p[1]);
  G.world.addBox(p[0]-1.5,p[1]-1.5,p[0]+1.5,p[1]+1.5,haut).sol=G.carte.fixe;}
 return r;}

/* un pan d'arcade de pierre tendu entre deux piliers de la carte (a vers b, rue à droite) */
function arc(ax,az,bx,bz,h,couleur){const l=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/l,tz=(bz-az)/l,s=l/W,m=new T.Matrix4().set(tx*s,0,-tz,ax, 0,h/HR,0,0, tz*s,0,tx,az, 0,0,0,1);
 poser('photo_arc',m,col(couleur),col(couleur),-99,-99,.3,0,(ax+bx)/2,(az+bz)/2);}

/* ---------- rangée de maisons mitoyennes ---------- */
function rangee(ax,az,bx,bz,prof,maisons){const len=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/len,tz=(bz-az)/len,nx=-tz,nz=tx;let u=0;
 maisons.forEach((o,i)=>{const l=i===maisons.length-1?len-u:Math.min(o.l||12,len-u);if(l<3)return;const u1=u+l,
  P=(w,d)=>[ax+tx*w+nx*d,az+tz*w+nz*d],pts=[P(u,0),P(u1,0),P(u1,-prof),P(u,-prof)],premier=i===0,dernier=i===maisons.length-1,
  /* le long du mur : 1 = façade sur rue ; 2 = pignon de bout de rangée ; 0 = mitoyen ou arrière */
  faces=(a,b)=>{const mx=(a[0]+b[0])/2-ax,mz=(a[1]+b[1])/2-az,w=mx*tx+mz*tz,d=mx*nx+mz*nz;return Math.abs(d)<.1?1:Math.abs(d+prof)<.1?2:(premier&&Math.abs(w)<.1)||(dernier&&Math.abs(w-len)<.1)?2:0;};
  ilot(pts,Object.assign({faces,chaines:false},o));u=u1;});}

/* ---------- mise en place et niveaux de détail ---------- */
let scene=null;
const DETAIL={low:[16,190],mid:[24,270],high:[48,460]},HABIT={low:38,mid:60,high:150};
const PETITS={table:70,chaise:60,potelet:90,applique:60,cheminee:240,chaine_g:200,chaine_d:200,enseigne:110,store:220,feu:160,barriere:160};
function finir(sc){scene=sc;if(!geos)return;matieres();
 for(const nom in poses){const liste=poses[nom],g=geos[nom];if(!g){console.warn('module inconnu : '+nom);continue;}
  for(let lod=0;lod<2;lod++){const src=g[lod];if(!src.index.count)continue;const geo=new T.BufferGeometry();for(const k in src.attributes)geo.setAttribute(k,src.attributes[k]);geo.setIndex(src.index);
   if(nom==='store'){const p=src.attributes.position,w=new Float32Array(p.count);for(let i=0;i<p.count;i++)w[i]=clamp(p.getZ(i),0,1);geo.setAttribute('aVent',new T.BufferAttribute(w,1));}
   const t2=new T.InstancedBufferAttribute(new Float32Array(liste.length*3),3),inf=new T.InstancedBufferAttribute(new Float32Array(liste.length*4),4);geo.setAttribute('aTint2',t2);geo.setAttribute('aInfo2',inf);
   const im=new T.InstancedMesh(geo,mat,liste.length);im.instanceColor=new T.InstancedBufferAttribute(new Float32Array(liste.length*3),3);
   im.frustumCulled=false;im.count=0;im.userData.ombre=false;im.matrixAutoUpdate=false;im.castShadow=nom!=='enseigne';im.receiveShadow=true;im.customDepthMaterial=depth;scene.add(im);
   meshes.push({im,liste,lod,nom,t2,inf});}}
 if(dalles.length){const p=[],nrm=[],uv=[],am=[],t2=[],inf=[],idx=[];
  for(const d of dalles){const n0=p.length/3,s=d.Q.map(q=>new T.Vector2(q[0],q[1])),tri=T.ShapeUtils.triangulateShape(s,[]);
   for(const q of d.Q){p.push(q[0],d.y,q[1]);nrm.push(0,1,0);uv.push(.999,.999);am.push(d.c);}
   for(const t of tri){const[a,b,c]=t.map(i=>d.Q[i]),cr=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);idx.push(n0+t[0],n0+(cr>0?t[1]:t[2]),n0+(cr>0?t[2]:t[1]));}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('aMat',new T.Float32BufferAttribute(am,1));
  geo.setAttribute('aTint2',new T.InstancedBufferAttribute(new Float32Array([1,1,1]),3));geo.setAttribute('aInfo2',new T.InstancedBufferAttribute(new Float32Array([-99,-99,.3,0]),4));geo.setIndex(idx);
  const im=new T.InstancedMesh(geo,mat,1);im.setMatrixAt(0,new T.Matrix4());im.setColorAt(0,new T.Color(1,1,1));im.frustumCulled=false;im.userData.ombre=false;im.receiveShadow=true;im.castShadow=true;im.customDepthMaterial=depth;scene.add(im);}}
let lx=1e9,lz=1e9,la=9,lniv='';const fwd=new T.Vector3();
function maj(cam,force){if(!scene||!cam||!cam.getWorldDirection)return;const p=cam.position;cam.getWorldDirection(fwd);const a=Math.atan2(fwd.x,fwd.z),niv=G.qualite.niveau;
 if(!force&&niv===lniv&&Math.hypot(p.x-lx,p.z-lz)<3&&Math.abs(wrap(a-la))<.16)return;lx=p.x;lz=p.z;la=a;lniv=niv;
 const[pres,loin]=DETAIL[niv]||DETAIL.mid,f=Math.hypot(fwd.x,fwd.z)||1,fx=fwd.x/f,fz=fwd.z/f,
  demi=Math.atan(Math.tan((cam.fov||60)*Math.PI/360)*(cam.aspect||1.8))+.22,cd=Math.cos(Math.min(demi,1.5)),sd=Math.sin(Math.min(demi,1.5));
 for(const M of meshes){const lim=Math.min(loin,PETITS[M.nom]?PETITS[M.nom]*(niv==='high'?1:niv==='mid'?.7:.5):loin),im=M.im,E=im.instanceMatrix.array,C=im.instanceColor.array,T2=M.t2.array,I=M.inf.array;let n=0;
  for(const q of M.liste){const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);if(d>lim||q.hab&&d>HABIT[niv]||(M.lod===0?d>=pres:d<pres))continue;
   /* hors du champ (avec la place des ombres tout près) */
   if(d>22){const av=dx*fx+dz*fz,cote=Math.abs(dz*fx-dx*fz);if(cote*cd-av*sd>7)continue;}
   q.m.toArray(E,n*16);q.c.toArray(C,n*3);q.c2.toArray(T2,n*3);I.set(q.i,n*4);n++;}
  im.count=n;im.visible=n>0;for(const[at,t]of[[im.instanceMatrix,16],[im.instanceColor,3],[M.t2,3],[M.inf,4]]){at.clearUpdateRanges();at.addUpdateRange(0,Math.max(1,n)*t);}im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true;M.t2.needsUpdate=true;M.inf.needsUpdate=true;}}
return{lire,facade,ilot,rangee,arc,objet,lueurs,emprises,finir,maj,MAT,HAUTEUR_ETAGE:H,HAUTEUR_RDC:HR,get pret(){return!!geos;},
 get stats(){const s={instances:0,triangles:0,appels:0};for(const M of meshes)if(M.im.count){s.appels++;s.instances+=M.im.count;s.triangles+=M.im.count*M.im.geometry.index.count/3;}return s;}};
})();
