/* Rendu : niveaux de qualité, ciel photo, éclairage (soleil, ombres, ambiance HDR), reflets du sol mouillé,
   halos lumineux et étalonnage. */
'use strict';
(()=>{
const T=THREE;
/* ---------- qualité : « auto » par défaut, réglage gardé dans la sauvegarde ---------- */
const PROFILS={
 low:{dpr:1,msaa:0,post:0,ombre:0,portee:0,solPx:512,facPx:256,carte:1024,relief:35,mobilier:90,brouillard:.7,reflet:0},
 mid:{dpr:1.25,msaa:4,post:4,ombre:1024,portee:42,solPx:512,facPx:384,carte:1024,relief:55,mobilier:130,brouillard:.85,reflet:0},
 high:{dpr:1.75,msaa:4,post:5,ombre:2048,portee:75,solPx:1024,facPx:512,carte:2048,relief:120,mobilier:260,brouillard:1,reflet:.5}};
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
 uRefl:{value:null},uReflM:{value:new T.Matrix4()},uReflK:{value:0}};
const SKY_GLSL=`uniform sampler2D uSkyA,uSkyB;uniform float uSkyK,uSkyRot;uniform vec3 uSkyTint,uHor;
vec3 skyDir(vec3 d){vec2 uv=vec2(atan(d.z,d.x)*.1591549+.5+uSkyRot,clamp(asin(clamp(d.y,0.,1.))*.63662,.006,.994));
 vec3 c=mix(texture2D(uSkyA,uv).rgb,texture2D(uSkyB,uv).rgb,uSkyK)*uSkyTint;return mix(uHor,c,smoothstep(-.01,.14,d.y));}
`;

let renderer,scene,camera,sun,hemi,sky,pmrem,envs={},envNom='',tex={},sunAz=0;
const mats=[];
/* couleurs par moment : soleil, force, ciel, sol, force, ambiance, exposition, brume */
const M={jour:['#fff0da',3.0,'#b9d0f5','#93826c',.75,.62,.95,'#a9bfd6'],soir:['#ffb277',2.3,'#c3aecb','#6b5248',.85,.5,1.05,'#a8899a'],
 nuit:['#8ea6e8',.4,'#46548c','#3a2c34',1.05,.45,1.2,'#1b1d34'],gris:['#dfe6ee',1.0,'#c3ccd8','#77736e',1.15,.62,1.0,'#8c96a2']};

/* azimut du soleil dans le panorama de jour : la colonne la plus lumineuse */
function azimut(nom){const d=G.assets.pixels(nom,0,0,2048,400,256,50);if(!d)return 0;let best=0,bx=0;for(let x=0;x<256;x++){let s=0;for(let y=0;y<50;y++){const o=(y*256+x)*4,l=d[o]+d[o+1]+d[o+2];if(l>735)s+=l;}if(s>best){best=s;bx=x;}}return bx/256;}
function skyTex(nom,c){const im=G.assets.img(nom);let t;
 if(im)t=new T.Texture(im);else{const cv=document.createElement('canvas');cv.width=4;cv.height=4;const g=cv.getContext('2d');g.fillStyle=c;g.fillRect(0,0,4,4);t=new T.Texture(cv);}
 t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;}
function envTex(nom){const d=G.assets.pixels(nom,0,0,256,256,256,256);if(!d)return null;const out=new Uint16Array(256*128*4),h=T.DataUtils.toHalfFloat;
 for(let y=0;y<128;y++)for(let x=0;x<256;x++){const i=(y*256+x)*4,e=d[i+128*256*4],k=e?Math.pow(2,e-136):0,o=((127-y)*256+x)*4;out[o]=h(d[i]*k);out[o+1]=h(d[i+1]*k);out[o+2]=h(d[i+2]*k);out[o+3]=h(1);}
 const t=new T.DataTexture(out,256,128,T.RGBAFormat,T.HalfFloatType);t.mapping=T.EquirectangularReflectionMapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
 const r=pmrem.fromEquirectangular(t).texture;t.dispose();return r;}

function init(sc,rd){scene=sc;renderer=rd;
 tex={jour:skyTex('ciel_jour','#6f97cc'),soir:skyTex('ciel_soir','#8a80a8'),nuit:skyTex('ciel_nuit','#141a34'),gris:skyTex('ciel_gris','#98a2ae')};
 sunAz=azimut('ciel_jour');U.uSkyA.value=tex.jour;U.uSkyB.value=tex.soir;
 pmrem=new T.PMREMGenerator(renderer);for(const n of['jour','nuit','gris'])envs[n]=envTex('env_'+n);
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
 configurer();}

/* matériau standard à suivre (force de l'ambiance réglée selon l'heure) */
function suivre(m,k){mats.push({m,k:k===undefined?1:k});return m;}

/* ---------- ambiance : appelée à chaque image ---------- */
const cb=new T.Color(),f=new T.Vector3();let gris=0,expo=1;
function melange(W,i,out){out.setScalar(0);for(const n in W){if(W[n]<=0)continue;cb.set(M[n][i]);out.r+=cb.r*W[n];out.g+=cb.g*W[n];out.b+=cb.b*W[n];}return out;}
const nombre=(W,i)=>{let s=0;for(const n in W)s+=M[n][i]*W[n];return s;};
function ambiance(dt,time,cam,px,pz,meteo,night){
 const couvert=meteo==='pluie'||meteo==='brume';
 gris+=((couvert?1:meteo==='nuages'?.35:0)-gris)*Math.min(1,dt?dt*.35:1);
 const soir=Math.max(0,1-Math.abs(time-6.9)/1.7,1-Math.abs(time-19.1)/1.9)*(1-night);
 const g=gris*(1-night*.7),W={jour:(1-night-soir)*(1-g),soir:soir*(1-g),nuit:night,gris:(1-night)*g};
 U.uNight.value=night;U.uWet.value+=((meteo==='pluie'?1:0)-U.uWet.value)*Math.min(1,dt*(meteo==='pluie'?.6:.1));U.uTime.value+=dt;
 /* ciel : les deux moments les plus présents */
 const ord=Object.keys(W).sort((a,b)=>W[b]-W[a]),a=ord[0],b=ord[1];
 U.uSkyA.value=tex[a];U.uSkyB.value=tex[b];U.uSkyK.value=W[a]+W[b]>0?W[b]/(W[a]+W[b]):0;
 U.uSkyTint.value.setScalar(meteo==='pluie'?1-.35*(1-night*.6):1);
 /* soleil : se lève à l'est, se couche à l'ouest, passe au sud ; la lune la nuit */
 const ang=(time-6)/13.5*Math.PI,d=U.uSunD.value;
 if(Math.sin(ang)>0&&night<.6)d.set(Math.cos(ang)*.75,clamp(Math.sin(ang)*.85,.3,.85),.48);else d.set(-.35,.75,.3);d.normalize();
 /* on tourne le panorama pour que son soleil soit à la bonne place */
 U.uSkyRot.value=a==='nuit'?0:sunAz-(Math.atan2(d.z,d.x)/(2*Math.PI)+.5);
 melange(W,0,sun.color);sun.intensity=nombre(W,1)*(meteo==='brume'?.6:1);
 U.uSunC.value.copy(sun.color).multiplyScalar(couvert?.1:1);
 melange(W,2,hemi.color);melange(W,3,hemi.groundColor);hemi.intensity=nombre(W,4);
 expo=nombre(W,6);renderer.toneMappingExposure=expo;
 melange(W,7,scene.fog.color);if(meteo==='pluie')scene.fog.color.multiplyScalar(.85);U.uHor.value.copy(scene.fog.color);
 const P=G.qualite.profil,k=P.brouillard;scene.fog.near=meteo==='brume'?25:meteo==='pluie'?60:170*k;scene.fog.far=meteo==='brume'?230:meteo==='pluie'?430:780*k;
 /* ambiance HDR */
 const nom=night>.55?'nuit':gris>.5?'gris':'jour';if(envs[nom]&&envNom!==nom){envNom=nom;scene.environment=envs[nom];}
 const ei=nombre(W,5)*(nom==='nuit'?1:1-soir*.3);for(const o of mats)o.m.envMapIntensity=ei*o.k;
 /* ombres : la boîte suit le joueur, devant la caméra, calée sur un pas fixe */
 if(P.ombre&&cam.getWorldDirection){const R=P.portee,pas=2*R/P.ombre*8;cam.getWorldDirection(f);
  const cx=Math.round((px+f.x*R*.45)/pas)*pas,cz=Math.round((pz+f.z*R*.45)/pas)*pas;sun.target.position.set(cx,0,cz);sun.position.set(cx+d.x*140,d.y*140,cz+d.z*140);}
 else sun.position.copy(d);
 const c=cam.position||cam;sky.position.set(c.x,0,c.z);}

/* ---------- images intermédiaires ---------- */
let W0=0,H0=0,rtMain=null,rtBloom=[],rtRefl=null;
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
const final=fsMat({t:{value:null},b:{value:null},expo:{value:1},halo:{value:.5},nuit:U.uNight,pluie:U.uWet,temps:U.uTime,ratio:{value:2}},
 `uniform sampler2D t,b;uniform float expo,halo,nuit,pluie,temps,ratio;varying vec2 v;
 vec3 fit(vec3 x){vec3 a=x*(x+.0245786)-.000090537,c=x*(.983729*x+.432951)+.238081;return a/c;}
 float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 void main(){vec2 q=v-.5;
  vec3 c=texture2D(t,v).rgb;c+=texture2D(b,v).rgb*halo;
  /* gouttes devant l'objectif */
  if(pluie>.05){float s=0.;for(int i=0;i<3;i++){float f=float(i);vec2 p=vec2((v.x+v.y*.06)*ratio*(38.+f*22.),v.y*(2.2+f)+temps*(5.+f*1.7));vec2 id=floor(p);float r=h(id+f*19.);
     s+=step(.93,r)*smoothstep(.09,.0,abs(fract(p.x)-.5))*smoothstep(1.,.35,fract(p.y))*(.6-f*.15);}c+=vec3(.16,.19,.25)*s*pluie;}
  c*=expo/.6;
  c=mat3(.59719,.07600,.02840, .35458,.90834,.13383, .04823,.01566,.83777)*c;c=fit(c);
  c=clamp(mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602)*c,0.,1.);
  /* étalonnage : ombres froides et lumières chaudes, contraste doux, vignettage */
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,1.1+nuit*.06);
  c+=mix(vec3(-.004,.0,.008),vec3(.010,.003,-.008),smoothstep(.0,.6,l))*(.6+nuit);
  c=clamp(c,0.,1.);
  c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  c=mix(c,c*c*(3.-2.*c),.16);
  c*=1.-dot(q,q)*.34;
  c+=(h(v*913.+fract(temps))-.5)/255.;
  gl_FragColor=vec4(c,1.);}`);

function configurer(){const P=G.qualite.profil;
 renderer.shadowMap.enabled=!!P.ombre;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 sun.castShadow=!!P.ombre;if(P.ombre){const s=sun.shadow;if(s.mapSize.x!==P.ombre){s.mapSize.set(P.ombre,P.ombre);if(s.map){s.map.dispose();s.map=null;}}
  const c=s.camera,R=P.portee;c.left=c.bottom=-R;c.right=c.top=R;c.near=20;c.far=320;c.updateProjectionMatrix();}
 liberer();scene.traverse(o=>{if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>m.needsUpdate=true);}});}
function liberer(){if(rtMain){rtMain.dispose();rtMain=null;}rtBloom.forEach(r=>r.dispose());rtBloom=[];if(rtRefl){rtRefl.dispose();rtRefl=null;}U.uRefl.value=null;U.uReflK.value=0;W0=H0=0;}
const size=new T.Vector2();
function cibles(){const P=G.qualite.profil;renderer.getDrawingBufferSize(size);const w=size.x|0,h=size.y|0;if(w===W0&&h===H0)return;liberer();W0=w;H0=h;
 const rt=(a,b,o)=>new T.WebGLRenderTarget(Math.max(2,a|0),Math.max(2,b|0),Object.assign({type:T.HalfFloatType,depthBuffer:false},o||{}));
 if(P.post){rtMain=rt(w,h,{depthBuffer:true,samples:P.msaa});for(let i=1;i<=P.post;i++)rtBloom.push(rt(w>>i,h>>i));}
 if(P.reflet)rtRefl=rt(w*P.reflet,h*P.reflet,{depthBuffer:true});}

/* objets ajoutés par les autres modules (voitures, personnages) : ils portent et reçoivent les ombres */
let compte=0;
function ombrer(){scene.traverse(o=>{if(!o.isMesh||o.userData.ombre!==undefined)return;const m=Array.isArray(o.material)?o.material[0]:o.material;
 o.userData.ombre=!!m&&!m.transparent&&!!(m.isMeshLambertMaterial||m.isMeshPhongMaterial||m.isMeshStandardMaterial);if(o.userData.ombre){o.castShadow=true;o.receiveShadow=true;}});}

/* reflet plan du sol mouillé : la scène vue par une caméra miroir */
const mir=new T.PerspectiveCamera(),fwd=new T.Vector3(),tg=new T.Vector3(),BIAIS=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
function reflet(sc,cam){const Y=.06;cam.updateMatrixWorld();cam.getWorldDirection(fwd);
 mir.position.set(cam.position.x,2*Y-cam.position.y,cam.position.z);tg.copy(cam.position).add(fwd);tg.y=2*Y-tg.y;mir.up.set(0,1,0).applyQuaternion(cam.quaternion);mir.up.y*=-1;mir.lookAt(tg);
 mir.projectionMatrix.copy(cam.projectionMatrix);mir.projectionMatrixInverse.copy(cam.projectionMatrixInverse);mir.updateMatrixWorld();
 U.uReflM.value.copy(BIAIS).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse);
 const hid=[];for(const o of G.render.sansReflet)if(o.visible){o.visible=false;hid.push(o);}
 U.uReflK.value=0;U.uRefl.value=null;renderer.setRenderTarget(rtRefl);renderer.clear();renderer.render(sc,mir);
 for(const o of hid)o.visible=true;U.uRefl.value=rtRefl.texture;U.uReflK.value=1;}

function passe(mat,dest,vider){fsMesh.material=mat;renderer.setRenderTarget(dest);if(vider)renderer.clear();renderer.render(fsScene,fsCam);}
function frame(sc,cam){const P=G.qualite.profil;cibles();if((compte++%20)===0&&P.ombre)ombrer();
 renderer.info.autoReset=false;renderer.info.reset();
 if(P.ombre)renderer.shadowMap.needsUpdate=true;
 if(rtRefl&&U.uWet.value>.05)reflet(sc,cam);else U.uReflK.value=0;
 if(!rtMain){renderer.setRenderTarget(null);renderer.render(sc,cam);return;}
 renderer.setRenderTarget(rtMain);renderer.render(sc,cam);
 const auto=renderer.autoClear;renderer.autoClear=false;
 bright.uniforms.t.value=rtMain.texture;bright.uniforms.px.value.set(.5/W0,.5/H0);bright.uniforms.seuil.value=lerp(2.2,1.0,U.uNight.value);passe(bright,rtBloom[0],true);
 for(let i=1;i<rtBloom.length;i++){const s=rtBloom[i-1];down.uniforms.t.value=s.texture;down.uniforms.px.value.set(.75/s.width,.75/s.height);passe(down,rtBloom[i],true);}
 for(let i=rtBloom.length-1;i>0;i--){const s=rtBloom[i];up.uniforms.t.value=s.texture;up.uniforms.px.value.set(1/s.width,1/s.height);up.uniforms.k.value=.8;passe(up,rtBloom[i-1],false);}
 final.uniforms.t.value=rtMain.texture;final.uniforms.b.value=rtBloom[0].texture;final.uniforms.expo.value=expo;final.uniforms.halo.value=lerp(.12,.42,U.uNight.value);final.uniforms.ratio.value=W0/H0;
 passe(final,null,true);renderer.autoClear=auto;}

G.render={U,SKY_GLSL,init,ambiance,frame,configurer,suivre,sansReflet:[],get stats(){const i=renderer.info.render;return{appels:i.calls,triangles:i.triangles,niveau:G.qualite.niveau};}};
})();
