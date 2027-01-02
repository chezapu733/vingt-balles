/* Les montagnes autour de Chambéry (données : assets/mont.js et assets/mont_*.jpg, tools/montagnes.py).
   Un maillage 3D du relief réel vu de la ville : chaque sommet est à sa vraie distance, ramenée au 1/60
   autour de la caméra, et habillé par ses images (matière, normale et distance, ombres et lumières).
   Soleil, voile de l'air, nuit, brume et pluie sont calculés à l'affichage.
   Dessiné juste après le ciel, sans toucher à la profondeur : la ville passe toujours devant. */
'use strict';
G.montagnes=(()=>{
const T=THREE,ECH=1/60,PARALLAXE=.5,
 /* point d'où le relief a été observé, en coordonnées du jeu */
 OBS=new T.Vector3(800,28,800);
let groupe=null,mat=null,croix=null,matCroix=null;

const u16=s=>{const b=atob(s),o=new Uint16Array(b.length>>1);for(let i=0;i<o.length;i++)o[i]=b.charCodeAt(i*2)|b.charCodeAt(i*2+1)<<8;return o;};
function image(nom,srgb){const im=G.assets.img(nom);if(!im)return null;const t=new T.Texture(im);if(srgb)t.colorSpace=T.SRGBColorSpace;
 t.wrapS=T.RepeatWrapping;t.wrapT=T.ClampToEdgeWrapping;t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;}

function maillage(M){const n=M.nc,P=M.parts.length,h=u16(M.h),d=u16(M.d),R=P+1,pos=new Float32Array((n+1)*R*3),idx=[];
 for(let i=0;i<=n;i++){const k=i%n,a=k/n*6.2831853,s=Math.sin(a),c=Math.cos(a),haut=M.el0+h[k]/65535*(M.el1-M.el0);
  for(let j=0;j<R;j++){const q=Math.max(0,j-1),dist=d[k*P+q]/65535*M.dmax*ECH,el=j?M.el0+(haut-M.el0)*M.parts[q]:-.14,o=(i*R+j)*3;
   pos[o]=s*dist;pos[o+1]=Math.tan(el)*dist;pos[o+2]=-c*dist;}
  if(i<n)for(let j=0;j<P;j++){const o=i*R+j;idx.push(o,o+R,o+1,o+1,o+R,o+R+1);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(idx);return g;}

const VS=`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const FS=`uniform sampler2D tAlb,tNor,tOmb;uniform float el0,el1,dmax,uNuit,uPluie,uBrume,uTemps;
uniform vec3 uSunD,uSol,uCiel,uSolAmb,uVoile,uVoileSoleil,uFond;varying vec3 vP;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
void main(){
 float az=atan(vP.x,-vP.z),el=atan(vP.y,length(vP.xz));
 vec2 uv=vec2(fract(az*.15915494),(el-el0)/(el1-el0));
 vec3 alb=texture2D(tAlb,uv).rgb,nd=texture2D(tNor,uv).rgb,ol=texture2D(tOmb,uv).rgb;
 float d=nd.b*nd.b*dmax,alt=298.+d*tan(el)/1.15+d*d/14600000.;
 vec3 n=vec3(nd.r*2.-1.,0.,nd.g*2.-1.);n.y=sqrt(max(.04,1.-n.x*n.x-n.z*n.z));n=normalize(n);
 /* ombres portées : celles du matin à l'est, du soir à l'ouest ; presque rien quand le soleil est haut */
 float ombre=mix(ol.g,ol.r,smoothstep(-.35,.35,uSunD.x));ombre=mix(ombre,max(ol.r,ol.g),smoothstep(.35,.72,uSunD.y));
 float face=dot(n,uSunD);
 vec3 c=alb*(uSol*max(face,0.)*ombre+mix(uSolAmb,uCiel,n.y*.5+.5)*(1.+.18*min(face,0.)));
 /* l'air entre nous et la montagne : bleuit et éclaircit avec la distance, plus épais dans les vallées */
 float epais=mix(1.3,.7,smoothstep(300.,2200.,alt));
 float a=1.-exp(-max(0.,d-600.)*epais/24000.);
 float vers=pow(max(dot(normalize(vec3(vP.x,0.,vP.z)),normalize(vec3(uSunD.x,0.,uSunD.z))),0.),4.);
 vec3 voile=mix(uVoile,uVoileSoleil,vers*.8);
 c=mix(c,voile,a*.92);
 /* pied des montagnes : il se fond dans l'air de la ville (même couleur que les immeubles lointains) */
 c=mix(c,uFond,(1.-smoothstep(-.004,.034,el))*.62);
 /* pluie : rideau gris et nuages accrochés aux sommets */
 if(uPluie>.005){float n1=br(vec2(uv.x*46.+uTemps*.012,alt/420.))*.65+br(vec2(uv.x*150.-uTemps*.03,alt/170.))*.35;
  float gris=dot(c,vec3(.3,.5,.2));c=mix(c,vec3(gris),uPluie*.45);
  c=mix(c,uFond*1.02,uPluie*(1.-exp(-d/6500.))*.9);
  float nuage=smoothstep(850.,1500.,alt+(n1-.5)*900.)*smoothstep(1500.,3500.,d);
  c=mix(c,uFond*vec3(.7,.72,.76)*(.8+.4*n1),nuage*uPluie*.96);}
 /* brume : la vallée disparaît, seules les crêtes se devinent au-dessus */
 if(uBrume>.005){float n2=br(vec2(uv.x*30.+uTemps*.008,alt/300.));
  float cache=mix(1.,.72,smoothstep(700.,1700.,alt+(n2-.5)*600.));c=mix(c,uFond,uBrume*cache*(1.-.04*n2));}
 /* les lumières des villages, la nuit : elles percent le voile de loin */
 if(uNuit>.02&&ol.b>.03){float vac=.75+.25*sin(uTemps*2.3+h2(floor(uv*vec2(4096.,288.)))*40.);
  c+=vec3(1.,.6,.25)*smoothstep(.05,.9,ol.b)*uNuit*vac*3.2*(1.-.9*uBrume)*(1.-.6*uPluie)*exp(-d/60000.);}
 c+=(h2(gl_FragCoord.xy*.01+fract(uTemps))-.5)*.004;
 gl_FragColor=vec4(max(c,0.),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

function construire(scene){const M=G.MONT;if(!M)return;const alb=image('mont_alb',true),nor=image('mont_nor'),omb=image('mont_omb');if(!alb||!nor||!omb)return;
 const U=G.render.U,C=()=>({value:new T.Color()});
 mat=new T.ShaderMaterial({side:T.DoubleSide,depthTest:false,depthWrite:false,fog:false,vertexShader:VS,fragmentShader:FS,
  uniforms:{tAlb:{value:alb},tNor:{value:nor},tOmb:{value:omb},el0:{value:M.el0},el1:{value:M.el1},dmax:{value:M.dmax},
   uNuit:U.uNight,uTemps:U.uTime,uSunD:U.uSunD,uPluie:{value:0},uBrume:{value:0},uSol:C(),uCiel:C(),uSolAmb:C(),uVoile:C(),uVoileSoleil:C(),uFond:C()}});
 groupe=new T.Group();
 const m=new T.Mesh(maillage(M),mat);m.frustumCulled=false;m.renderOrder=-5;m.userData.ombre=false;groupe.add(m);
 /* la Croix du Nivolet, sur son rebord de falaise (grossie pour qu'on la devine, éclairée la nuit) */
 {const[a,el,d]=M.croix,r=d*ECH,y=Math.tan(el)*r,H=120*ECH,W=H*.62,e=H*.17;
  matCroix=new T.MeshBasicMaterial({color:0xffffff,depthTest:false,depthWrite:false,fog:false,transparent:true});
  const g=new T.PlaneGeometry(e,H);g.translate(0,H/2-H*.04,0);const g2=new T.PlaneGeometry(W,e*.9);g2.translate(0,H*.68,0);
  croix=new T.Group();for(const q of[g,g2]){const p=new T.Mesh(q,matCroix);p.renderOrder=-4;p.frustumCulled=false;p.userData.ombre=false;croix.add(p);}
  croix.position.set(Math.sin(a)*r,y,-Math.cos(a)*r);croix.rotation.y=-a;groupe.add(croix);}
 scene.add(groupe);}

const t=new T.Color(),melange=(c,a,b,k)=>c.set(a).lerp(t.set(b),k);
function update(cam,nuit,fog){if(!groupe)return;const c=cam.position||cam,U=G.render.U,u=mat.uniforms,mp=G.render.meteo.pluie,mb=G.render.meteo.brume;
 /* les sommets sont relatifs au point d'observation, réduits : on garde la moitié du déplacement de la caméra
    (assez pour que les plans glissent les uns sur les autres, sans grossir les coteaux proches) */
 groupe.position.set(c.x-(c.x-OBS.x)*ECH*PARALLAXE,c.y-(c.y-OBS.y)*ECH*PARALLAXE,c.z-(c.z-OBS.z)*ECH*PARALLAXE);
 const soleil=U.uSunC.value,gris=clamp(1-(soleil.r+soleil.g)/(nuit>.5?.5:1.15),0,1)*(1-nuit);
 /* chaleur : 0 en plein jour, 1 quand le soleil est orange */
 const dore=clamp((soleil.r-soleil.b-.34)*2.2,0,1)*(1-nuit);
 u.uPluie.value=mp;u.uBrume.value=mb;
 u.uSol.value.copy(soleil).multiplyScalar(lerp(1.35,.16,nuit)*(1-.5*mp));
 if(dore>0)u.uSol.value.lerp(t.setRGB(1.45,.6,.3),dore*.6);
 melange(u.uCiel.value,'#a4c0ee','#27345f',nuit);u.uCiel.value.lerp(t.set('#b9bfc8'),gris).multiplyScalar(lerp(.78,.3,nuit));
 melange(u.uSolAmb.value,'#8c8270','#10141f',nuit);u.uSolAmb.value.multiplyScalar(lerp(.55,.5,nuit));
 /* couleur de l'air : bleu de l'horizon le jour, mauve et rose le soir, presque noir la nuit */
 melange(u.uVoile.value,'#8fb2dc','#9b93b4',dore);u.uVoile.value.lerp(t.copy(fog.color),gris).lerp(t.set('#131a31'),nuit);
 melange(u.uVoileSoleil.value,'#b9cde6','#f0b487',dore);u.uVoileSoleil.value.lerp(t.copy(fog.color),gris).lerp(t.set('#1d2340'),nuit);
 u.uFond.value.copy(fog.color);
 /* la croix : pierre claire le jour, illuminée la nuit */
 matCroix.color.set('#ece6d6').lerp(t.setRGB(3.2,2.7,1.9),nuit);matCroix.opacity=clamp(1-mb*1.3-mp*.8,0,1);croix.visible=matCroix.opacity>.02;}

return{construire,update};})();
