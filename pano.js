/* Façades photo : les vrais murs de Chambéry (assets/pano.js + assets/pano*.jpg, voir tools/pano/).
   Un maillage par page d'atlas et par carré de 200 m : quelques appels de dessin de plus, pas davantage. */
'use strict';
G.pano=(()=>{
const T=THREE,D=G.PANO,cases=new Map(),lots=new Map(),mats=[];
const cle=(x,z)=>Math.round(x)+','+Math.round(z);
for(const p of(D?D.pans:[]))cases.set(cle(p[0],p[1]),p);
/* le pan de mur (ax,az)-(bx,bz) a-t-il sa photo ? */
function pan(ax,az,bx,bz){const x=(ax+bx)/2,z=(az+bz)/2;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const p=cases.get(cle(x+i,z+j));if(p&&Math.abs(p[0]-x)<.15&&Math.abs(p[1]-z)<.15)return p;}return null;}
/* hauteur vue sur les photos pour un bâtiment (anneaux de contour) ; 0 s'il n'en a pas */
function hauteur(anneaux){const h=[];for(const r of anneaux)for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,p=pan(r[i],r[i+1],r[j],r[j+1]);if(p)h.push(p[7]);}
 if(!h.length)return 0;h.sort((a,b)=>a-b);return h[h.length>>1];}
/* pose le pan : de la hauteur y0 à h, le haut de la photo au sommet du mur */
function poser(p,ax,az,bx,bz,nx,nz,y0,h){if(h-y0<.3)return;const S=D.taille,k=p[2]+':'+Math.floor(ax/200)+','+Math.floor(az/200);
 let L=lots.get(k);if(!L)lots.set(k,L={page:p[2],p:[],n:[],u:[],i:[]});
 const n=L.p.length/3,dy=(x,z)=>G.carte.dy(x,z),ua=p[3]/S,ub=p[5]/S,v=y=>1-(p[6]-(p[6]-p[4])*y/h)/S,o=.03;
 for(const[x,z,u,y]of[[ax,az,ua,y0],[bx,bz,ub,y0],[bx,bz,ub,h],[ax,az,ua,h]]){L.p.push(x+nx*o,y+dy(x,z),z+nz*o);L.n.push(nx,0,nz);L.u.push(u,v(y));}
 L.i.push(n,n+1,n+2,n,n+2,n+3);}
function matiere(page){if(mats[page])return mats[page];
 const t=new T.TextureLoader().load('assets/pano'+page+'.jpg');t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
 const m=new T.MeshStandardMaterial({map:t,roughness:.95,metalness:0});
 /* la photo porte déjà sa lumière : on la laisse un peu parler d'elle-même, surtout à l'ombre */
 m.onBeforeCompile=sh=>{sh.uniforms.uNight=G.render.U.uNight;
  sh.fragmentShader='uniform float uNight;\n'+sh.fragmentShader
   .replace('#include <map_fragment>','#include <map_fragment>\nvec3 photo=diffuseColor.rgb;diffuseColor.rgb*=.55;')
   .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=photo*(.4*(1.-uNight)+vec3(.035,.045,.08)*uNight);');};
 m.customProgramCacheKey=()=>'pano';G.render.suivre(m,.7);return mats[page]=m;}
const meshes=[];
function finir(scene){for(const L of lots.values()){const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(L.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(L.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(L.u,2));g.setIndex(L.i);g.computeBoundingSphere();
  const m=new T.Mesh(g,matiere(L.page));m.matrixAutoUpdate=false;m.userData.ombre=false;/* la photo a déjà ses ombres : on n'en rajoute pas */m.receiveShadow=false;scene.add(m);meshes.push(m);}
 lots.clear();}
return{pan,hauteur,poser,finir,meshes};
})();
