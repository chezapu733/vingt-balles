/* Rendu : niveaux de qualité, ciel photo, éclairage (soleil, ombres, ambiance HDR), reflets du sol mouillé,
   halos lumineux et étalonnage. */
'use strict';
(()=>{
const T=THREE;
/* ---------- qualité : « auto » par défaut, réglage gardé dans la sauvegarde ---------- */
const PROFILS={
 low:{dpr:1,msaa:0,post:0,ombre:0,portee:0,solPx:512,facPx:256,carte:1024,relief:35,mobilier:90,autos:55,brouillard:.7,reflet:0,eau:0,ao:0,rayons:0,flou:0,pcss:0,herbe:0},
 mid:{dpr:1.75,msaa:4,post:4,ombre:1024,portee:42,solPx:512,facPx:384,carte:1024,relief:36,mobilier:95,autos:75,brouillard:.85,reflet:0,eau:0,ao:1,rayons:18,flou:5,pcss:0,herbe:500},
 high:{dpr:1.75,msaa:4,post:5,ombre:2048,portee:75,solPx:1024,facPx:512,carte:2048,relief:110,mobilier:260,autos:150,brouillard:1,reflet:.5,eau:.5,ao:1,rayons:40,flou:10,pcss:1,herbe:2200}};
let detecte=null;
function detecter(){if(detecte)return detecte;const tel=matchMedia('(pointer: coarse)').matches||/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
 const faible=(navigator.deviceMemory&&navigator.deviceMemory<=2)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=3);
 return detecte=faible?'low':tel?'mid':'high';}
G.qualite={
 liste:[{id:'auto',nom:'Auto'},{id:'low',nom:'Fluide'},{id:'mid',nom:'Équilibrée'},{id:'high',nom:'Belle'}],
 get choix(){return PROFILS[G.save.quality]?G.save.quality:'auto';},
 get niveau(){return PROFILS[G.save.quality]?G.save.quality:detecter();},
 get profil(){return PROFILS[this.niveau];},
 regler(id){if(PROFILS[id])G.save.quality=id;else delete G.save.quality;G.persist();if(G.applyQuality)G.applyQuality();}};

/* ---------- uniformes partagés par le ciel, l'eau, les vitres et le sol ---------- */
const U={uSkyA:{value:null},uSkyB:{value:null},uSkyK:{value:0},uSkyRot:{value:0},uSkyTint:{value:new T.Color(1,1,1)},uHor:{value:new T.Color()},
 uNight:{value:0},uWet:{value:0},uTime:{value:0},uSunD:{value:new T.Vector3(0,1,0)},uSunC:{value:new T.Color()},
 uSoleil:{value:null},uDore:{value:0},uVent:{value:.4},uMouille:{value:0},uRefl:{value:null},uReflM:{value:new T.Matrix4()},uReflK:{value:0},uEau:{value:null},uEauM:{value:new T.Matrix4()},uEauK:{value:0}};
/* ciel : panoramas photo, et pour le jour clair un ciel de fin d'après-midi dessiné (voile doré, nuages éclairés) */
const SKY_GLSL=`uniform sampler2D uSkyA,uSkyB;uniform float uSkyK,uSkyRot,uDore;uniform vec3 uSkyTint,uHor,uSoleil;
float skyH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float skyN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(skyH(i),skyH(i+vec2(1,0)),f.x),mix(skyH(i+vec2(0,1)),skyH(i+1.),f.x),f.y);}
float skyF(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=skyN(p)*a;p=p*2.13+vec2(3.1,1.7);a*=.5;}return s;}
vec3 skyDir(vec3 d){vec2 uv=vec2(atan(d.z,d.x)*.1591549+.5+uSkyRot,clamp(asin(clamp(d.y,0.,1.))*.63662,.006,.994));
 vec3 c=mix(texture2D(uSkyA,uv).rgb,texture2D(uSkyB,uv).rgb,uSkyK)*uSkyTint;
 if(uDore>0.){float h=max(d.y,0.);
  /* plein midi : bleu franc, horizon pâle, quelques nuages, éblouissement en haut à droite de la rue de départ */
  vec3 g=mix(vec3(.55,.74,.97),vec3(.19,.42,.88),smoothstep(0.,.2,h));g=mix(g,vec3(.07,.22,.66),smoothstep(.16,.8,h));
  vec2 q=d.xz/(h+.14);float n=skyF(q*1.3+vec2(7.3,2.1)),cl=smoothstep(.56,.8,n)*smoothstep(.04,.22,h);
  g=mix(g,mix(vec3(.82,.87,.96),vec3(1.12,1.1,1.06),smoothstep(.62,.9,n)),cl*.8);
  float s=max(dot(d,vec3(.883,.39,-.254)),0.);g+=vec3(1.05,.98,.85)*(pow(s,14.)*.3+pow(s,220.)*1.6)+vec3(.2,.17,.1)*pow(max(dot(d,uSoleil),0.),8.);
  c=mix(c,g,uDore);}
 return mix(uHor,c,smoothstep(-.01,.05+.09*(1.-uDore),d.y));}
`;

let renderer,scene,camera,sun,hemi,sky,pmrem,envs={},envNom='',tex={},sunAz=0,sunAzS=0,brume=0,soirK=0;
const mats=[];
/* couleurs par moment : soleil, force, ciel, sol, force, ambiance, exposition, brume */
const M={jour:['#fff0d6',3.5,'#b9d0f8','#c2b49c',1.35,1.06,1.03,'#a2bbdc'],soir:['#ffa45c',3.1,'#a9bce4','#96735a',1.2,1.04,1.0,'#a89488'],
 nuit:['#8ea6e8',.55,'#5a6aa8','#4a3840',1.6,.75,1.3,'#1b1d34'],gris:['#dfe6ee',.9,'#c3ccd8','#8a857e',1.45,.9,.99,'#7f8995']};

/* azimut du soleil dans le panorama de jour : la colonne la plus lumineuse */
function azimut(nom){const d=G.assets.pixels(nom,0,0,2048,400,256,50);if(!d)return 0;let best=0,bx=0;for(let x=0;x<256;x++){let s=0;for(let y=0;y<50;y++){const o=(y*256+x)*4,l=d[o]+d[o+1]+d[o+2];if(l>735)s+=l;}if(s>best){best=s;bx=x;}}return bx/256;}
function skyTex(nom,c){const im=G.assets.img(nom);let t;
 if(im)t=new T.Texture(im);else{const cv=document.createElement('canvas');cv.width=4;cv.height=4;const g=cv.getContext('2d');g.fillStyle=c;g.fillRect(0,0,4,4);t=new T.Texture(cv);}
 t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;}
function envTex(nom){const d=G.assets.pixels(nom,0,0,256,256,256,256);if(!d)return null;const out=new Uint16Array(256*128*4),h=T.DataUtils.toHalfFloat;
 for(let y=0;y<128;y++)for(let x=0;x<256;x++){const i=(y*256+x)*4,e=d[i+128*256*4],k=e?Math.pow(2,e-136):0,o=((127-y)*256+x)*4;out[o]=h(d[i]*k);out[o+1]=h(d[i+1]*k);out[o+2]=h(d[i+2]*k);out[o+3]=h(1);}
 const t=new T.DataTexture(out,256,128,T.RGBAFormat,T.HalfFloatType);t.mapping=T.EquirectangularReflectionMapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
 const r=pmrem.fromEquirectangular(t).texture;t.dispose();return r;}

function init(sc,rd){scene=sc;renderer=rd;U.uSoleil.value=U.uSunD.value;
 tex={jour:skyTex('ciel_jour','#6f97cc'),soir:skyTex('ciel_soir','#8a80a8'),nuit:skyTex('ciel_nuit','#141a34'),gris:skyTex('ciel_gris','#98a2ae')};
 sunAz=azimut('ciel_jour');sunAzS=azimut('ciel_soir');if(G.qualite.profil.pcss)ombresDouces();U.uSkyA.value=tex.jour;U.uSkyB.value=tex.soir;
 pmrem=new T.PMREMGenerator(renderer);for(const n of['jour','nuit','gris','soir'])envs[n]=envTex('env_'+n);
 hemi=new T.HemisphereLight(0xbcd4ff,0x93826c,.8);sun=new T.DirectionalLight(0xfff0da,3);scene.add(hemi,sun,sun.target);
 sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;
 scene.fog=new T.Fog(0xa9bfd6,160,760);
 sky=new T.Mesh(new T.SphereGeometry(900,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:U,
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:SKY_GLSL+`uniform vec3 uSunD,uSunC;uniform float uNight;varying vec3 d;
  void main(){vec3 v=normalize(d);vec3 c=skyDir(v);float s=max(dot(v,uSunD),0.);
   c+=uSunC*(smoothstep(.99955,.99975,s)*9.+pow(s,900.)*.9)*(1.-uNight*.85);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));
 sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
 lumieres();configurer();}

/* ---------- lumière volumétrique des phares et des lampadaires, et lumière d'appoint de nuit ---------- */
let phares=null,spot=null,appoint=null,rempli=null,cones=null,compteCones=0;
function matFaisceau(force,couleur){return new T.ShaderMaterial({uniforms:{k:{value:force},c:{value:new T.Color(couleur)},uTime:U.uTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,side:T.DoubleSide,
 vertexShader:`varying vec3 vN,vV,vW;varying float vL;void main(){vec4 p=vec4(position,1.);vec3 n=normal;
  #ifdef USE_INSTANCING
   p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
  #endif
  vec4 w=modelMatrix*p;vW=w.xyz;vL=uv.y;vN=normalize(mat3(modelMatrix)*n);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float k,uTime;uniform vec3 c;varying vec3 vN,vV,vW;varying float vL;
  float h(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
  float br(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
  void main(){float face=abs(dot(normalize(vN),normalize(vV)));
   float a=pow(face,2.2)*pow(clamp(vL,0.,1.),1.7)*smoothstep(-.05,.5,vW.y)*smoothstep(.6,3.,length(vV));
   a*=.6+.8*br(vW*.9+vec3(uTime*.5,-uTime*.25,uTime*.33));
   gl_FragColor=vec4(c*a*k,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});}
/* cône de sommet à l'origine, qui s'ouvre vers +z (uv.y : 1 à la source, 0 au bout) */
function cone(r0,r1,l){const g=new T.CylinderGeometry(r0,r1,l,20,6,true);g.translate(0,-l/2,0);g.rotateX(-Math.PI/2);return g;}
function lumieres(){const niv=G.qualite.niveau;
 /* lumière renvoyée par le ciel et les façades d'en face : les côtés à l'ombre restent lisibles */
 rempli=new T.DirectionalLight(0xcfdcff,0);scene.add(rempli,rempli.target);
 appoint=new T.PointLight(0xaab8ff,0,13,1.8);scene.add(appoint);
 if(niv!=='low'){spot=new T.SpotLight(0xfff0d0,0,48,.52,.65,1.35);scene.add(spot,spot.target);}
 phares=new T.Group();const m=matFaisceau(.3,'#ffefd0'),g=cone(.09,1.5,13);for(const s of[-1,1]){const c=new T.Mesh(g,m);c.userData.cote=s;c.userData.ombre=false;c.renderOrder=4;phares.add(c);}phares.visible=false;scene.add(phares);
 const lg=cone(.22,2.6,4.9);lg.rotateX(Math.PI/2);
 cones=new T.InstancedMesh(lg,matFaisceau(.2,'#ffbc72'),16);cones.userData.ombre=false;cones.frustumCulled=false;cones.renderOrder=4;cones.count=0;cones.visible=false;scene.add(cones);
 G.render.sansReflet.push(phares,cones);}
function faisceaux(px,pz,cam,meteo,night){const gm=G.game,P=gm&&gm.P,car=P&&P.car,y=P?P.y||0:0;
 const d=U.uSunD.value;const a0=G.carte.alt(px,pz);rempli.target.position.set(px,a0,pz);rempli.position.set(px-d.x*60,a0+45,pz-d.z*60);rempli.intensity=(1-night)*.95;
 /* appoint : on distingue les personnages la nuit */
 const c=cam.position||cam,dx=c.x-px,dz=c.z-pz,l=Math.hypot(dx,dz)||1;appoint.position.set(px+dx/l*2.2,a0+y+3,pz+dz/l*2.2);appoint.intensity=night*14;
 const mp=niveaux.pluie,mb=niveaux.brume,nuit=clamp(night*1.4+Math.max(.8*mb,.5*mp),0,1),allume=car&&nuit>.3&&car.def&&car.def.type!=='kart';
 phares.visible=!!allume;if(spot)spot.intensity=allume?900*nuit:0;
 if(allume){const fx=Math.sin(car.ang),fz=Math.cos(car.ang),L=(car.v&&car.v.len||4)/2,w=(car.v&&car.v.wid||2)/2-.35,hy=(car.def.type==='boat'?-.3:.68);
  phares.children[0].material.uniforms.k.value=.17+Math.max(.22*mb,.14*mp);
  for(const q of phares.children){const s=q.userData.cote;q.position.set(car.x+fx*(L-.1)+fz*w*s,hy+G.carte.alt(car.x,car.z),car.z+fz*(L-.1)-fx*w*s);q.rotation.set(.045,car.ang,0,'YXZ');}
  if(spot){spot.position.set(car.x+fx*(L+.1),1+G.carte.alt(car.x,car.z),car.z+fz*(L+.1));spot.target.position.set(car.x+fx*(L+14),G.carte.alt(car.x+fx*(L+14),car.z+fz*(L+14)),car.z+fz*(L+14));}}
 const halo=night*lerp(lerp(.28,.75,mp),1,mb),pts=G.render.lampes;cones.visible=halo>.05&&!!pts;
 if(cones.visible){cones.material.uniforms.k.value=.2*halo;if((compteCones++%15)===0){const pres=[];for(let i=0;i<pts.length;i+=3){const d=(pts[i]-px)**2+(pts[i+2]-pz)**2;if(d<75*75)pres.push([d,i]);}pres.sort((a,b)=>a[0]-b[0]);
   const m=new T.Matrix4(),n=Math.min(16,pres.length);for(let k=0;k<n;k++){const i=pres[k][1];cones.setMatrixAt(k,m.makeTranslation(pts[i],pts[i+1],pts[i+2]));}cones.count=n;cones.instanceMatrix.needsUpdate=true;}}}

/* ombres « PCSS » : nettes au pied de l'objet, de plus en plus floues en s'éloignant */
function ombresDouces(){const C=T.ShaderChunk;if(C.pcss)return;C.pcss=true;
 C.shadowmap_pars_fragment=C.shadowmap_pars_fragment.replace('float getShadow(','vec2 vogel(int i,int n){float r=sqrt((float(i)+.5)/float(n)),t=float(i)*2.399963;return vec2(cos(t),sin(t))*r;}\n\tfloat getShadow(')
 .replace('#if defined( SHADOWMAP_TYPE_PCF )',`#if defined( SHADOWMAP_TYPE_PCF_SOFT )
   float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853;mat2 rot=mat2(cos(ph),sin(ph),-sin(ph),cos(ph));
   float zr=shadowCoord.z,bl=0.,nb=0.,cherche=shadowRadius*.13;
   for(int i=0;i<10;i++){float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+rot*vogel(i,10)*cherche));if(d<zr){bl+=d;nb+=1.;}}
   if(nb>.5){float pen=clamp((zr-bl/nb)*shadowRadius,1./shadowMapSize.x,cherche*1.5);float s=0.;for(int i=0;i<26;i++)s+=texture2DCompare(shadowMap,shadowCoord.xy+rot*vogel(i,26)*pen,zr);shadow=s/26.;}
  #elif defined( SHADOWMAP_TYPE_PCF )`);}

/* carrosseries (actors.js) : on remplace leur matériau par un matériau physique — chrome presque lisse,
   peinture vernie, vitres miroir, pneus mats — d'après leur attribut « shine » */
let carPBR=null;
function voiturePBR(){if(carPBR)return carPBR;carPBR=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0});
 carPBR.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);sh.vertexShader='attribute float shine;varying float vShine;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShine=shine;');
  sh.fragmentShader='varying float vShine;uniform float uWet,uNight;\n'+SKY_GLSL+sh.fragmentShader
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   if(vShine>.1){vec3 rr=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.);
    totalEmissiveRadiance+=skyDir(normalize(vec3(rr.x,abs(rr.y)+.02,rr.z)))*(.025+.3*fr)*(1.+.5*uWet)*(1.-.75*uNight)*smoothstep(-.25,.15,rr.y);}`)
   .replace('#include <roughnessmap_fragment>','float k=vShine;float roughnessFactor=k>.6?.07:k>.4?.04:k>.25?.3:k>.17?.19:k>.1?.3:k>.05?.38:k>.02?.55:.92;roughnessFactor*=1.-.45*uWet*step(.02,k);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=k>.6?1.:k>.4?.75:k>.25?.8:k>.17?.5:k>.1?.45:0.;');};
 carPBR.customProgramCacheKey=()=>'voiture';return suivre(carPBR,1.35);}

/* matériau standard à suivre (force de l'ambiance réglée selon l'heure) */
function suivre(m,k){mats.push({m,k:k===undefined?1:k});return m;}

/* ---------- ambiance : appelée à chaque image ---------- */
const cb=new T.Color(),f=new T.Vector3();let gris=0,expo=1;
/* le temps change en douceur : le ciel se couvre d'abord, puis la pluie s'intensifie ; à la fin elle cesse avant que ça se découvre.
   Tout ce qui dépend du temps lit ces niveaux (0 à 1), jamais le nom du temps. */
const niveaux={pluie:0,brume:0,prets:false};
function suivreTemps(dt,meteo){const veutP=meteo==='pluie'?1:0,veutB=meteo==='brume'?1:0,veutG=veutP||veutB?1:meteo==='nuages'?.35:0,
  vers=(v,but,monte,baisse)=>v+clamp(but-v,-dt/baisse,dt/monte);
 if(!niveaux.prets){niveaux.prets=true;niveaux.pluie=veutP;niveaux.brume=veutB;gris=veutG;return;}
 gris=vers(gris,niveaux.pluie>.3&&veutG<gris?gris:veutG,14,22);
 niveaux.pluie=vers(niveaux.pluie,veutP&&gris>.55?1:0,18,12);
 niveaux.brume=vers(niveaux.brume,veutB,25,25);}
function melange(W,i,out){out.setScalar(0);for(const n in W){if(W[n]<=0)continue;cb.set(M[n][i]);out.r+=cb.r*W[n];out.g+=cb.g*W[n];out.b+=cb.b*W[n];}return out;}
const nombre=(W,i)=>{let s=0;for(const n in W)s+=M[n][i]*W[n];return s;};
function ambiance(dt,time,cam,px,pz,meteo,night){
 suivreTemps(dt,meteo);const mp=niveaux.pluie,mb=niveaux.brume,couvert=Math.max(mp,mb);
 const soir=clamp(Math.max(1-Math.abs(time-6.9)/1.7,2.3-Math.abs(time-18.4)),0,1)*(1-night);soirK=soir*(1-gris);brume=mb;
 const g=gris*(1-night*.7),W={jour:(1-night-soir)*(1-g),soir:soir*(1-g),nuit:night,gris:(1-night)*g};
 U.uNight.value=night;U.uWet.value+=(mp-U.uWet.value)*Math.min(1,dt*(mp>U.uWet.value?.25:.06));U.uTime.value+=dt;
 /* les gouttes sur l'objectif cessent avec la pluie ; le sol, lui, reste mouillé un moment */
 final.uniforms.pluie.value=Math.min(mp,U.uWet.value);
 /* ciel : les deux moments les plus présents */
 const ord=Object.keys(W).sort((a,b)=>W[b]-W[a]),a=ord[0],b=ord[1];
 U.uSkyA.value=tex[a];U.uSkyB.value=tex[b];U.uSkyK.value=W[a]+W[b]>0?W[b]/(W[a]+W[b]):0;
 U.uSkyTint.value.setScalar(1-.35*(1-night*.6)*mp);
 /* soleil : se lève à l'est, se couche à l'ouest, passe au sud ; la lune la nuit */
 const ang=(time-6)/13*Math.PI,d=U.uSunD.value;
 if(Math.sin(ang)>0&&night<.6)d.set(.2+Math.cos(ang)*.9,clamp(Math.sin(ang)*.75,.25,.74),.65);else d.set(-.35,.75,.3);d.normalize();
 /* on tourne le panorama pour que son soleil soit à la bonne place */
 U.uDore.value=clamp((W.jour+W.soir*.55)*(1-gris),0,1);
 U.uMouille.value=mp;
 U.uSkyRot.value=a==='nuit'?0:(a==='soir'?sunAzS:sunAz)-(Math.atan2(d.z,d.x)/(2*Math.PI)+.5);
 melange(W,0,sun.color);sun.intensity=nombre(W,1)*(1-.4*mb);
 U.uSunC.value.copy(sun.color).multiplyScalar(1-.9*couvert);
 melange(W,2,hemi.color);melange(W,3,hemi.groundColor);hemi.intensity=nombre(W,4);
 expo=nombre(W,6);renderer.toneMappingExposure=expo;
 melange(W,7,scene.fog.color);scene.fog.color.multiplyScalar(1-.15*mp);U.uHor.value.copy(scene.fog.color);
 const P=G.qualite.profil,k=P.brouillard;/* par beau temps l'air est clair : les coteaux lointains gardent leurs couleurs devant les montagnes. Ce qu'on dessine
   (portee), lui, ne change pas : seule la pluie ou la brume referment la vue */
 scene.fog.near=lerp(lerp(P.post?330:150,60,mp),25,mb);scene.fog.far=lerp(lerp(P.post?1650:900,430,mp),230,mb);G.render.portee=lerp(lerp(780*k,430,mp),230,mb);
 /* ambiance HDR */
 const nom=night>.55?'nuit':gris>.5?'gris':soir>.55?'soir':'jour';if(envs[nom]&&envNom!==nom){envNom=nom;scene.environment=envs[nom];}
 const ei=nombre(W,5);for(const o of mats)o.m.envMapIntensity=ei*o.k;
 /* ombres : la boîte suit le joueur, devant la caméra, calée sur un pas fixe */
 if(P.ombre&&cam.getWorldDirection){const R=P.portee,pas=2*R/P.ombre*8;cam.getWorldDirection(f);
  const cx=Math.round((px+f.x*R*.45)/pas)*pas,cz=Math.round((pz+f.z*R*.45)/pas)*pas;const a1=G.carte.alt(cx,cz);sun.target.position.set(cx,a1,cz);sun.position.set(cx+d.x*140,a1+d.y*140,cz+d.z*140);}
 else sun.position.copy(d);
 const c=cam.position||cam;sky.position.set(c.x,c.y,c.z);
 faisceaux(px,pz,cam,meteo,night);}

/* ---------- images intermédiaires ---------- */
let W0=0,H0=0,rtMain=null,rtBloom=[],rtRefl=null,rtEau=null,rtAO=null,rtRay=null;
const fsCam=new T.OrthographicCamera(-1,1,1,-1,0,1),fsGeo=new T.BufferGeometry();
fsGeo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));fsGeo.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
const fsMesh=new T.Mesh(fsGeo),fsScene=new T.Scene();fsScene.add(fsMesh);fsMesh.frustumCulled=false;
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fsMat=(uniforms,fragmentShader,o)=>new T.ShaderMaterial(Object.assign({uniforms,vertexShader:VS,fragmentShader,depthTest:false,depthWrite:false,fog:false},o||{}));
const bright=fsMat({t:{value:null},px:{value:new T.Vector2()},seuil:{value:1}},`uniform sampler2D t;uniform vec2 px;uniform float seuil;varying vec2 v;
 vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(14.));float l=max(c.r,max(c.g,c.b));return c*max(0.,l-seuil)/max(l,1e-4);}
 void main(){gl_FragColor=vec4((s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.25,1.);}`);
const down=fsMat({t:{value:null},px:{value:new T.Vector2()}},`uniform sampler2D t;uniform vec2 px;varying vec2 v;
 void main(){vec3 c=texture2D(t,v+px*vec2(-1,-1)).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb+texture2D(t,v+px).rgb;gl_FragColor=vec4(c*.25,1.);}`);
const up=fsMat({t:{value:null},px:{value:new T.Vector2()},k:{value:1}},`uniform sampler2D t;uniform vec2 px;uniform float k;varying vec2 v;
 void main(){vec3 c=texture2D(t,v).rgb*4.;
 c+=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*2.;
 c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(c/16.*k,1.);}`,{blending:T.AdditiveBlending,transparent:true});
/* occlusion ambiante d'après la profondeur : creux, dessous des voitures et des arbres */
const PROF=`uniform sampler2D tD;uniform mat4 invP;vec3 vue(vec2 u){vec4 p=invP*vec4(u*2.-1.,texture2D(tD,u).x*2.-1.,1.);return p.xyz/p.w;}`;
const occl=fsMat({tD:{value:null},invP:{value:new T.Matrix4()},px:{value:new T.Vector2()},ech:{value:1}},`uniform sampler2D tD;uniform mat4 invP;uniform vec2 px;uniform float ech;varying vec2 v;
 /* on lit la profondeur au centre d'un texel : entre deux, l'arrondi dessine des rayures */
 vec3 vue(vec2 u){u=(floor(u*2./px)+.5)*px*.5;vec4 p=invP*vec4(u*2.-1.,texture2D(tD,u).x*2.-1.,1.);return p.xyz/p.w;}
 void main(){vec3 p=vue(v);if(p.z<-90.){gl_FragColor=vec4(1.);return;}
  vec3 a=vue(v+vec2(px.x,0.))-p,b=p-vue(v-vec2(px.x,0.)),c=vue(v+vec2(0.,px.y))-p,d=p-vue(v-vec2(0.,px.y));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
  float r=clamp(ech*.8/-p.z,.014,.12),ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,o=0.;
  for(int i=0;i<14;i++){float t=float(i)*2.399963+ph,rr=sqrt((float(i)+.5)/14.)*r;vec3 q=vue(v+vec2(cos(t),sin(t)*px.y/px.x)*rr)-p;float l=dot(q,q);o+=max(0.,dot(n,q)*inversesqrt(l+1e-4)-.14)/(1.+l*l*1.6);}
  float k=clamp(1.-o/14.*3.4,0.,1.);gl_FragColor=vec4(mix(k,1.,smoothstep(45.,90.,-p.z)));}`);
/* rayons du soleil dans la brume, coupés par tout ce qui passe devant (arbres, immeubles) */
const rayons=fsMat({tD:{value:null},t:{value:null},sol:{value:new T.Vector2()},ratio:{value:2},n:{value:30}},`uniform sampler2D tD,t;uniform vec2 sol;uniform float ratio;uniform int n;varying vec2 v;
 void main(){vec2 d=(sol-v)/float(n);vec2 u=v;float som=0.,poids=1.;vec3 c=vec3(0.);
  for(int i=0;i<64;i++){if(i>=n)break;u+=d*.92;if(texture2D(tD,u).x>.99999){vec2 e=(u-sol)*vec2(ratio,1.);c+=min(texture2D(t,u).rgb,vec3(3.))*max(0.,1.-length(e)*1.7)*poids;}som+=poids;poids*=.965;}
  gl_FragColor=vec4(c/max(som,1.),1.);}`);
const final=fsMat({brumeK:{value:0},sol:{value:new T.Vector3()},brumeF:{value:new T.Color(1.1,.72,.45)},brumeC:{value:new T.Color(.40,.40,.47)},oeil:{value:new T.Vector3()},tD:{value:null},tAO:{value:null},tR:{value:null},rk:{value:0},aok:{value:0},invVP:{value:new T.Matrix4()},prevVP:{value:new T.Matrix4()},auto:{value:new T.Vector4()},flou:{value:0},nb:{value:8},pao:{value:new T.Vector2()},t:{value:null},b:{value:null},expo:{value:1},halo:{value:.5},nuit:U.uNight,pluie:{value:0},temps:U.uTime,ratio:{value:2},tx:{value:new T.Vector2()},net:{value:.22}},
 `uniform sampler2D t,b,tD,tAO,tR;uniform float expo,halo,nuit,pluie,temps,ratio,rk,aok,flou,brumeK;uniform vec3 sol,brumeF,brumeC,oeil;uniform mat4 invVP,prevVP;uniform vec4 auto;uniform vec2 pao,tx;uniform float net;uniform int nb;varying vec2 v;
 vec3 monde(vec2 u){vec4 p=invVP*vec4(u*2.-1.,texture2D(tD,u).x*2.-1.,1.);return p.xyz/p.w;}
 vec3 fit(vec3 x){vec3 a=x*(x+.0245786)-.000090537,c=x*(.983729*x+.432951)+.238081;return a/c;}
 float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 void main(){vec2 q=v-.5;
  vec3 c=texture2D(t,v).rgb;
  /* netteté : on accentue l'écart avec les quatre voisins, sans dépasser un halo */
  {vec3 m=(texture2D(t,v+vec2(tx.x,0.)).rgb+texture2D(t,v-vec2(tx.x,0.)).rgb+texture2D(t,v+vec2(0.,tx.y)).rgb+texture2D(t,v-vec2(0.,tx.y)).rgb)*.25;c=max(c+clamp(c-m,-c*.35,c*.35+.02)*net*2.,0.);}
  /* flou de mouvement : plusieurs instants le long du déplacement de la caméra ; la voiture reste nette */
  if(flou>0.){vec3 w=monde(v);if(distance(w,auto.xyz)>auto.w){vec4 pp=prevVP*vec4(w,1.);vec2 vel=(v-(pp.xy/pp.w*.5+.5))*flou;float l=length(vel);vel*=min(1.,.018/max(l,1e-5));
     if(l>.002){vec3 s=c;float m=1.;float j=h(v*517.+temps)-.5;for(int i=0;i<16;i++){if(i>=nb)break;vec2 u=v-vel*((float(i)+.5+j)/float(nb)-.5);if(distance(monde(u),auto.xyz)>auto.w){s+=texture2D(t,u).rgb;m+=1.;}}c=s/m;}}}
  if(aok>0.){float o=(texture2D(tAO,v+pao).r+texture2D(tAO,v-pao).r+texture2D(tAO,v+vec2(pao.x,-pao.y)).r+texture2D(tAO,v+vec2(-pao.x,pao.y)).r)*.17+(texture2D(tAO,v+vec2(pao.x*2.2,0.)).r+texture2D(tAO,v-vec2(pao.x*2.2,0.)).r+texture2D(tAO,v+vec2(0.,pao.y*2.2)).r+texture2D(tAO,v-vec2(0.,pao.y*2.2)).r)*.08;c*=mix(1.,o,aok);}
  /* perspective aérienne : voile froid au loin, doré du côté du soleil, plus dense près du sol */
  if(brumeK>0.){float z=texture2D(tD,v).x;if(z<.99999){vec3 w=monde(v),r=w-oeil;float d=length(r);vec3 u=r/max(d,1e-3);
    float s=max(dot(u,sol),0.),dens=brumeK*(.35+.65*exp(-max(0.,w.y)/34.)),a=1.-exp(-max(0.,d-60.)*dens);
    vec3 bc=mix(brumeC,brumeF,pow(s,3.));c=mix(c,bc,min(a,.9));c+=brumeF*pow(s,8.)*a*.22;}}
  c+=texture2D(b,v).rgb*halo;
  if(rk>0.)c+=texture2D(tR,v).rgb*rk;
  /* gouttes devant l'objectif */
  if(pluie>.05){float s=0.;for(int i=0;i<3;i++){float f=float(i);vec2 p=vec2((v.x+v.y*.06)*ratio*(38.+f*22.),v.y*(2.2+f)+temps*(5.+f*1.7));vec2 id=floor(p);float r=h(id+f*19.);
     s+=step(.93,r)*smoothstep(.09,.0,abs(fract(p.x)-.5))*smoothstep(1.,.35,fract(p.y))*(.6-f*.15);}c+=vec3(.16,.19,.25)*s*pluie;}
  c*=expo/.6;
  c=mat3(.59719,.07600,.02840, .35458,.90834,.13383, .04823,.01566,.83777)*c;c=fit(c);
  c=clamp(mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602)*c,0.,1.);
  /* étalonnage : plein jour franc, lumières à peine chaudes, ombres à peine bleues */
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,1.15+nuit*.03);
  c*=mix(vec3(.97,.99,1.035),vec3(1.035,1.005,.955),smoothstep(.015,.5,l));
  c+=vec3(.0006,.0012,.0032)*(1.-smoothstep(0.,.25,l))*(1.+nuit);
  c=clamp(c,0.,1.);
  c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  c=mix(c,c*c*(3.-2.*c),.32);
  c=c*.99+vec3(.006,.006,.008);
  c*=1.-dot(q,q)*.18;
  c+=(h(v*913.+fract(temps))-.5)/255.;
  gl_FragColor=vec4(c,1.);}`);

function configurer(){const P=G.qualite.profil;
 renderer.shadowMap.enabled=!!P.ombre;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 sun.castShadow=!!P.ombre;if(P.ombre){const s=sun.shadow;if(s.mapSize.x!==P.ombre){s.mapSize.set(P.ombre,P.ombre);if(s.map){s.map.dispose();s.map=null;}}
  const c=s.camera,R=P.portee;c.left=c.bottom=-R;c.right=c.top=R;c.near=20;c.far=320;s.radius=T.ShaderChunk.pcss?300*.016/(2*R):1;/* la pénombre variable, une fois installée, vaut pour tous les niveaux */sun.shadow.normalBias=.06;c.updateProjectionMatrix();}
 liberer();scene.traverse(o=>{if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>m.needsUpdate=true);}});}
function liberer(){for(const r of[rtMain,rtRefl,rtEau,rtAO,rtRay,...rtBloom])if(r){if(r.depthTexture)r.depthTexture.dispose();r.dispose();}rtMain=rtRefl=rtEau=rtAO=rtRay=null;rtBloom=[];U.uRefl.value=null;U.uReflK.value=0;U.uEau.value=null;U.uEauK.value=0;W0=H0=0;}
const size=new T.Vector2();
function cibles(){const P=G.qualite.profil;renderer.getDrawingBufferSize(size);const w=size.x|0,h=size.y|0;if(w===W0&&h===H0)return;liberer();W0=w;H0=h;
 const rt=(a,b,o)=>new T.WebGLRenderTarget(Math.max(2,a|0),Math.max(2,b|0),Object.assign({type:T.HalfFloatType,depthBuffer:false},o||{}));
 if(P.post){rtMain=rt(w,h,{depthBuffer:true,samples:P.msaa});{rtMain.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);}
  for(let i=1;i<=P.post;i++)rtBloom.push(rt(w>>i,h>>i));if(P.ao)rtAO=rt(w/2,h/2);if(P.rayons)rtRay=rt(w/4,h/4);}
 if(P.eau)rtEau=rt(w*P.eau,h*P.eau,{depthBuffer:true});
 if(P.reflet)rtRefl=rt(w*P.reflet,h*P.reflet,{depthBuffer:true});}

/* objets ajoutés par les autres modules (voitures, personnages) : ils portent et reçoivent les ombres */
let compte=0;
function ombrer(){scene.traverse(o=>{if(!o.isMesh)return;if(o.geometry.attributes.shine&&o.material.isMeshPhongMaterial)o.material=voiturePBR();if(o.userData.ombre!==undefined)return;const m=Array.isArray(o.material)?o.material[0]:o.material;
 o.userData.ombre=!!m&&!m.transparent&&!!(m.isMeshLambertMaterial||m.isMeshPhongMaterial||m.isMeshStandardMaterial);if(o.userData.ombre){o.castShadow=true;o.receiveShadow=true;}});}

/* reflet plan du sol mouillé : la scène vue par une caméra miroir */
const mir=new T.PerspectiveCamera(),fwd=new T.Vector3(),tg=new T.Vector3(),BIAIS=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
function miroir(sc,cam,Y,cible,caches,M){cam.updateMatrixWorld();cam.getWorldDirection(fwd);
 mir.position.set(cam.position.x,2*Y-cam.position.y,cam.position.z);tg.copy(cam.position).add(fwd);tg.y=2*Y-tg.y;mir.up.set(0,1,0).applyQuaternion(cam.quaternion);mir.up.y*=-1;mir.lookAt(tg);
 mir.projectionMatrix.copy(cam.projectionMatrix);mir.projectionMatrixInverse.copy(cam.projectionMatrixInverse);mir.updateMatrixWorld();
 M.copy(BIAIS).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse);
 const hid=[];for(const o of caches)if(o.visible){o.visible=false;hid.push(o);}
 renderer.setRenderTarget(cible);renderer.clear();renderer.render(sc,mir);
 for(const o of hid)o.visible=true;}
/* la mer ou le canal sont-ils assez près pour mériter un reflet ? */
function eauProche(p){return p.z>1330||(p.z>640&&p.z<860)||p.x<110||(p.x>1380&&p.z>800)||p.x>1500;}
const sp=new T.Vector3(),vp=new T.Matrix4(),prevVP=new T.Matrix4();let vpOk=false;
function passe(mat,dest,vider){fsMesh.material=mat;renderer.setRenderTarget(dest);if(vider)renderer.clear();renderer.render(fsScene,fsCam);}
const k_brume=1;
function frame(sc,cam){const P=G.qualite.profil;cibles();if((compte++%6)===0)ombrer();
 renderer.info.autoReset=false;renderer.info.reset();
 /* dans un local de la Combine, labo_int.js substitue sa propre scène et sa caméra : rendu direct, sans reflets
    ni effets d'écran (ils liraient la profondeur de la pièce avec la caméra de la ville) */
 if(G.laboInt&&G.laboInt.inside){const e=renderer.toneMappingExposure;renderer.toneMappingExposure=1;renderer.setRenderTarget(null);renderer.render(sc,cam);renderer.toneMappingExposure=e;vpOk=false;return;}
 if(P.ombre)renderer.shadowMap.needsUpdate=G.qualite.niveau==='high'||compte%2===1;/* téléphone : ombres une image sur deux */
 U.uReflK.value=0;U.uRefl.value=null;U.uEauK.value=0;U.uEau.value=null;
 if(rtEau&&eauProche(cam.position)){miroir(sc,cam,G.carte.alt(cam.position.x,cam.position.z)-1.1,rtEau,G.render.sansReflet,U.uEauM.value);U.uEau.value=rtEau.texture;U.uEauK.value=1;}
 if(rtRefl&&Math.max(U.uWet.value,U.uMouille.value)>.05){miroir(sc,cam,G.carte.alt(cam.position.x,cam.position.z)+.06,rtRefl,G.render.sansReflet,U.uReflM.value);U.uRefl.value=rtRefl.texture;U.uReflK.value=1;}
 if(!rtMain){renderer.setRenderTarget(null);renderer.render(sc,cam);return;}
 renderer.setRenderTarget(rtMain);renderer.render(sc,cam);
 const auto=renderer.autoClear;renderer.autoClear=false;
 bright.uniforms.t.value=rtMain.texture;bright.uniforms.px.value.set(.5/W0,.5/H0);bright.uniforms.seuil.value=lerp(1.45,1.0,U.uNight.value);passe(bright,rtBloom[0],true);
 for(let i=1;i<rtBloom.length;i++){const s=rtBloom[i-1];down.uniforms.t.value=s.texture;down.uniforms.px.value.set(.75/s.width,.75/s.height);passe(down,rtBloom[i],true);}
 for(let i=rtBloom.length-1;i>0;i--){const s=rtBloom[i];up.uniforms.t.value=s.texture;up.uniforms.px.value.set(1/s.width,1/s.height);up.uniforms.k.value=.8;passe(up,rtBloom[i-1],false);}
 const F=final.uniforms,D=rtMain.depthTexture;
 /* occlusion ambiante */
 F.aok.value=0;if(rtAO&&D){const u=occl.uniforms;u.tD.value=D;u.invP.value.copy(cam.projectionMatrixInverse);u.px.value.set(1/rtAO.width,1/rtAO.height);u.ech.value=cam.projectionMatrix.elements[0]*.5;passe(occl,rtAO,true);F.tAO.value=rtAO.texture;F.aok.value=1-U.uNight.value*.4;F.pao.value.set(1.2/rtAO.width,1.2/rtAO.height);}
 /* rayons de soleil */
 F.rk.value=0;if(rtRay&&D){sp.copy(U.uSunD.value).multiplyScalar(500).add(cam.position).project(cam);cam.getWorldDirection(fwd);const face=fwd.dot(U.uSunD.value);
  const k=(.08+soirK*.24+brume*.7)*(1-U.uNight.value)*clamp(face*2,0,1)*(1-U.uWet.value*.8);
  if(k>.02&&Math.abs(sp.x)<1.6&&Math.abs(sp.y)<1.6){const u=rayons.uniforms;u.tD.value=D;u.t.value=rtMain.texture;u.sol.value.set(sp.x*.5+.5,sp.y*.5+.5);u.ratio.value=W0/H0;u.n.value=P.rayons;passe(rayons,rtRay,true);F.tR.value=rtRay.texture;F.rk.value=k;}}
 /* flou de mouvement en conduisant */
 const auto_=G.game&&G.game.P.car,v=auto_?Math.hypot(auto_.vx||0,auto_.vz||0):0;
 vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);F.flou.value=0;
 /* léger, et seulement à vive allure : au-delà on ne lit plus la route */
 if(D&&P.flou&&auto_&&v>20&&vpOk){F.flou.value=clamp((v-20)/30,0,1)*.35;F.nb.value=P.flou;F.invVP.value.copy(vp).invert();F.prevVP.value.copy(prevVP);F.auto.value.set(auto_.x,(auto_.y||0)+.8,auto_.z,auto_.v&&auto_.v.len?auto_.v.len*.62:3);}
 F.tD.value=D;prevVP.copy(vp);vpOk=true;
 /* brume : réglage d'après le temps qu'il fait */
 F.brumeK.value=0;if(D){F.invVP.value.copy(vp).invert();F.oeil.value.copy(cam.position);F.sol.value.copy(U.uSunD.value);
  const n=U.uNight.value;F.brumeK.value=lerp(.0004,.012,brume)*(1-n*.8)*k_brume;F.brumeF.value.setRGB(.82,.86,.94).lerp(cb.set('#2a2440'),n);F.brumeC.value.setRGB(.46,.62,.86).lerp(cb.set('#14182c'),n).lerp(cb.set('#8a929d'),gris*(1-n));F.brumeF.value.lerp(F.brumeC.value,gris);}
 F.t.value=rtMain.texture;F.tx.value.set(1/W0,1/H0);F.b.value=rtBloom[0].texture;final.uniforms.expo.value=expo;final.uniforms.halo.value=lerp(.2,.42,U.uNight.value);final.uniforms.ratio.value=W0/H0;
 passe(final,null,true);renderer.autoClear=auto;}

G.render={meteo:niveaux,U,SKY_GLSL,init,ambiance,frame,configurer,suivre,voiture:voiturePBR,sansReflet:[],get stats(){const i=renderer.info.render;return{appels:i.calls,triangles:i.triangles,niveau:G.qualite.niveau};}};
})();
